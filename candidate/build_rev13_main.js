#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const LIVE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev12_readback.json');
const LIVE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const CAND = path.join(ROOT, 'candidate');
const PATCH_OUT = path.join(CAND, 'patch_rev13.json');
const MAIN_OUT = path.join(CAND, 'wf_main_rev13_candidate.json');
const CHILD_CAND = path.join(CAND, 'wf_child_rev13_candidate.json');
const REVERT_OUT = path.join(CAND, 'revert_main_rev13.json');

const { repack } = require(path.join(ROOT, 'tools', 'repack_lib.js'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib.js'));

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function sha256Str(s) {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex');
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function countOcc(haystack, needle) {
  let n = 0, i = 0;
  while ((i = haystack.indexOf(needle, i)) >= 0) { n++; i += needle.length; }
  return n;
}

function assertCleanCode(text, label) {
  if (/\u2014/.test(text)) throw new Error('Hygiene violation: raw u2014 in ' + label);
  if (/\r/.test(text)) throw new Error('Hygiene violation: CR in ' + label);
}

function assertNoAdjacentBracesInExpr(wf, label) {
  function scan(val, where) {
    if (typeof val === 'string') {
      if (val.startsWith('={{') && val.endsWith('}}')) {
        const inner = val.slice(3, -2);
        if (inner.includes('}}')) {
          throw new Error(`Adjacent "}}" inside expression in ${label} at ${where}: ${inner.slice(0, 180)}`);
        }
      }
    } else if (Array.isArray(val)) {
      val.forEach((v, i) => scan(v, `${where}[${i}]`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) scan(v, `${where}.${k}`);
    }
  }
  for (const n of wf.nodes || []) scan(n.parameters, `node(${n.name}).parameters`);
}

function splitLib(jsCode) {
  const a = jsCode.indexOf('\n/*LIB*/') + 8;
  const b = jsCode.lastIndexOf('\n/*MAP*/');
  const c = jsCode.lastIndexOf('\n/*END*/');
  const li = jsCode.indexOf('\n/*LIDX*/', c);
  const le = jsCode.indexOf('\n', li + 9);
  const cnt = (le - (li + 9)) / 12;
  const lines = JSON.parse('[' + Array.from({ length: cnt }, (_, k) => {
    const x = li + 9 + k * 12;
    const s = parseInt(jsCode.slice(x, x + 6), 36);
    const t = parseInt(jsCode.slice(x + 6, x + 12), 36);
    return jsCode.slice(a + s, a + t);
  }).join(',') + ']');
  return { lines, header: jsCode.slice(0, a), map: JSON.parse(jsCode.slice(b + 8, c)) };
}

function makeDirectExecNode(name, pos, { famExpr, modelExpr, bodyExpr, cacheKeyExpr, convIdExpr, stageExpr, onError = 'continueRegularOutput' }) {
  return {
    parameters: {
      workflowId: { __rl: true, mode: 'id', value: '__DIRECT_LLM_WF_ID__' },
      workflowInputs: {
        mappingMode: 'defineBelow',
        value: {
          fam: famExpr,
          model: modelExpr,
          body: bodyExpr,
          cache_key: cacheKeyExpr,
          conv_id: convIdExpr,
          stage: stageExpr
        },
        matchingColumns: [],
        attemptToConvertTypes: false,
        convertFieldsToString: false,
        schema: [
          { id: 'fam', displayName: 'fam', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'model', displayName: 'model', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'body', displayName: 'body', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'any', removed: false },
          { id: 'cache_key', displayName: 'cache_key', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'conv_id', displayName: 'conv_id', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'stage', displayName: 'stage', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false }
        ]
      },
      mode: 'each',
      options: { waitForSubWorkflow: true }
    },
    type: 'n8n-nodes-base.executeWorkflow',
    typeVersion: 1.2,
    position: pos,
    id: crypto.randomUUID(),
    name,
    onError
  };
}

// Unified OpenRouter WRAPPER_V1 for remaining direct OpenRouter HTTP nodes (PJP, Batch Rest, Panel Reserve/Synthesis/Diagnostic/Verdict/QR/Debaters openrouter)
function makeUnifiedOpenRouterWrapperExpr(inputExpr) {
  const fn =
    "(__b=>{if(!__b||typeof __b!=='object')return __b;let o=__b;const md=String(o.model||'');" +
    "if(/^z-ai\\//.test(md))o=Object.assign({},o,{provider:{order:['z-ai'],allow_fallbacks:false} });" +
    "if(md==='openai/gpt-6.2-sol')o=Object.assign({},o,{provider:{ignore:['azure']} });" +
    "if(/^(?:meta|qwen|google|anthropic)\\//.test(md)&&Array.isArray(o.messages)){let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });let marks=0;o.messages=o.messages.map((m,i)=>{if(!m)return m;if(m.role==='system'&&typeof m.content==='string'&&m.content.length>0&&marks<4){marks++;return {role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'} }]};}if(i===k&&typeof m.content==='string'&&marks<4){marks++;return {role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'} }]};}return m;});}" +
    "return o;})(" + inputExpr + ")";
  return '={{ ' + fn + ' }}';
}

const FAM_EXPR_FN =
  "((f,m)=>{f=String(f||'').trim().toLowerCase();if(f==='google')return 'gemini';if(f==='xai'||f==='x-ai')return 'grok';if(f==='xiaomi')return 'mimo';if(f)return f;m=String(m||'').trim().toLowerCase();if(/^anthropic\\/|^claude-/.test(m))return 'anthropic';if(/^openai\\/|^gpt-/.test(m))return 'openai';if(/^(?:google\\/|models\\/)?gemini-/.test(m))return 'gemini';if(/^(?:x-ai\\/)?grok-/.test(m))return 'grok';if(/^(?:deepseek\\/)?deepseek-/.test(m))return 'deepseek';if(/^(?:xiaomi\\/)?mimo-/.test(m))return 'mimo';return 'openrouter';})";

const CURE_ROUTE_EXPR_FN =
  "((skip,f,m)=>{if(skip)return 6;const fam=" + FAM_EXPR_FN + "(f,m);const i=['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic'].indexOf(fam);return i>=0?i:5;})";

// Build patch ops verified against live Main snapshot
function buildPatchOps(wf) {
  const ops = [];
  const nodeByName = Object.fromEntries(wf.nodes.map(n => [n.name, n]));
  const libJs = nodeByName['Shared Library'].parameters.jsCode;
  const { lines: L, map: M } = splitLib(libJs);

  function addNodeOp(nodeName, id, find, replace, count = 1) {
    assertCleanCode(replace, `node:${nodeName}:${id}`);
    const n = nodeByName[nodeName];
    if (!n) throw new Error('Missing node for nodeOp: ' + nodeName);
    const tgt = (nodeName !== 'Shared Library' && n.parameters && typeof n.parameters.jsCode === 'string' && n.parameters.jsCode.includes('/*LIB*/'))
      ? 'stub_upgrade'
      : 'node';
    ops.push({ id, target: tgt, workflow: 'main', node: nodeName, find, replace, count });
  }

  function addLibOp(libIndex, id, find, replace, count = 1) {
    assertCleanCode(replace, `LIB[${libIndex}]:${id}`);
    if (countOcc(L[libIndex], find) !== count) {
      throw new Error(`Anchor check failed on LIB[${libIndex}] (${id}): expected ${count}, got ${countOcc(L[libIndex], find)}`);
    }
    ops.push({ id, target: 'lib', lib_index: libIndex, find, replace, count });
  }

  function addMapEditOp(key, pIndex, id, find, replace, count = 1) {
    assertCleanCode(replace, `MAP[${key}].p[${pIndex}]:${id}`);
    const entry = M[key];
    if (!entry || !Array.isArray(entry.p) || !Array.isArray(entry.p[pIndex]) || typeof entry.p[pIndex][0] !== 'string') {
      throw new Error(`Missing MAP[${key}].p[${pIndex}] inline string for ${id}`);
    }
    const text = entry.p[pIndex][0];
    if (countOcc(text, find) !== count) {
      throw new Error(`Anchor check failed on MAP[${key}].p[${pIndex}] (${id}): expected ${count}, got ${countOcc(text, find)}`);
    }
    ops.push({ id, target: 'map_edit', key, p_index: pIndex, find, replace, count });
  }

  // =========================================================================
  // 1. LIB OPS: Cure families, E-ONE flag, SB/Gate/LateGate Gemini+All-fam,
  //    Alternate Build direct routing + Gemini/Anthropic, Panel Cure TRIAL skip,
  //    Reread gate, Panel Tokens accounting
  // =========================================================================

  // LIB[796]: expand CURE_FAMS adding '__skip__' at index 6 and 'anthropic' at index 7
  addLibOp(
    796,
    'lib-cure-fams-7',
    "const CURE_FAMS=['deepseek','openai','gemini','grok','mimo','openrouter'];",
    "const CURE_FAMS=['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic'];"
  );

  // LIB[517]: allow intentionally skipped trial items (trial_skipped) not to inflate enfSilent -> drv_uncured
  addLibOp(
    517,
    'lib-enf-silent-trial-skip',
    "const enfSilent=x=>!!(x&&x.silent===true&&x.rule!=='K-ML'&&x.rule!=='K-SU'&&x.rule!=='K-RUD'&&x.rule!=='K-GLS');",
    "const enfSilent=x=>!!(x&&x.silent===true&&x.trial_skipped!==true&&x.rule!=='K-ML'&&x.rule!=='K-SU'&&x.rule!=='K-RUD'&&x.rule!=='K-GLS');"
  );

  // LIB[519]: clearer why text for trial_skipped items
  addLibOp(
    519,
    'lib-enf-trial-why-skip',
    "const enfTrialWhy=(x,why)=>enfLive(x)?why:(enfSilent(x)?'TRIAL rule, NO WRITTEN RESPONSE: counts in drv_uncured like a LIVE item (silence count)':'TRIAL rule (recorded and answered; it removes no seat)')+(why?': '+why:'');",
    "const enfTrialWhy=(x,why)=>enfLive(x)?why:(x&&x.trial_skipped?'TRIAL rule (skipped LLM cure under cure_trial_resend=false; it removes no seat)':enfSilent(x)?'TRIAL rule, NO WRITTEN RESPONSE: counts in drv_uncured like a LIVE item (silence count)':'TRIAL rule (recorded and answered; it removes no seat)')+(why?': '+why:'');"
  );

  // LIB[1055]: propagate trial_only_skip onto cureVerdicts output without triggering drv_uncured
  addLibOp(
    1055,
    'lib-cure-verdicts-trial-skip',
    "if(!reply||!reply.ok)return res('UNCURED','cure call failed: '+(reply?reply.why:'no reply'),null);",
    "if(!reply||!reply.ok){const __ts=((reply&&reply.trial_only_skip)||(x&&x.trial_skipped)||(!reply&&!enfLive(x)));const z=res('UNCURED',__ts?'skipped LLM cure under cure_trial_resend=false (0 enforced K- defects)':'cure call failed: '+(reply?reply.why:'no reply'),null);if(__ts)z.trial_skipped=true;return z;}"
  );

  // LIB[3333]: Panel Cure Build 1..3 skip when seat has 0 enforced K- defects & cure_trial_resend !== true
  addLibOp(
    3333,
    'lib-panel-cure-skip-trial-only',
    "if(!s||!items.length)return [{json:{cure:{who:'panel',idx:i,seat:s?s.seat:null,skip:'no violation in this seat',items:[]}}}];",
    "const __ctTrial=(($('Init Seats').first().json||{}).cure_trial_resend===true);const __hasEnf=items.some(x=>enfLive(x)||enfSilent(x));if(!s||!items.length)return [{json:{cure:{who:'panel',idx:i,seat:s?s.seat:null,skip:'no violation in this seat',items:[]}}}];if(!__ctTrial&&!__hasEnf){items.forEach(x=>{if(x&&typeof x==='object')x.trial_skipped=true;});return [{json:{cure:{who:'panel',idx:i,seat:s.seat,skip:'trial-only items (0 enforced K- defects; cure_trial_resend=false)',trial_only_skip:true,items}}}];}"
  );

  // LIB[3321]: normalize Anthropic system array when cureBody runs
  addLibOp(
    3321,
    'lib-cure-body-append',
    "b.messages=(b.messages||[]).concat([{role:'assistant',content:answer},{role:'user',content:ask}]);",
    "b.messages=(b.messages||[]).concat([{role:'assistant',content:answer},{role:'user',content:ask}]);if(b.system&&typeof b.system==='string')b.system=[{type:'text',text:b.system,cache_control:{type:'ephemeral',ttl:'1h'}}];"
  );

  // LIB[3344]: Alternate Cure Build & R2 Alternate Cure Build -> dynamic fam instead of hardcoded 'openrouter'
  addLibOp(
    3344,
    'lib-alt-cure-fam',
    "out.push({json:{cure:{who:'alternate',k,idx:a.idx,seat:a.seat,fam:'openrouter',model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody('openrouter',a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});",
    "const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;out.push({json:{cure:{who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});"
  );

  // LIB[2000] & LIB[2002]: Panel Cure Normalize 1..3 -> preserve trial_only_skip marker when reply skipped
  addLibOp(
    2000,
    'lib-cure-norm-trial-skip-1',
    "const __fd=!!(it.json&&it.json.fum_done);const reply=__fd?fumJoin2024(it.json.fum_first,cureText(it.json.fum_call||{}),it.json.fum_items,it.json.fum_others,src):(it.json&&it.json.cure&&it.json.cure.skip)?{ok:false,text:null,why:it.json.cure.skip}:cureText(it.json);",
    "const __fd=!!(it.json&&it.json.fum_done);const __ts=!!(it.json&&it.json.cure&&it.json.cure.trial_only_skip);const reply=__fd?fumJoin2024(it.json.fum_first,cureText(it.json.fum_call||{}),it.json.fum_items,it.json.fum_others,src):(it.json&&it.json.cure&&it.json.cure.skip)?{ok:false,text:null,trial_only_skip:__ts,why:it.json.cure.skip}:cureText(it.json);"
  );
  addLibOp(
    2002,
    'lib-cure-norm-trial-skip-2',
    "const __fd=!!(it.json&&it.json.fum_done);const reply=__fd?fumJoin2024(it.json.fum_first,cureText(it.json.fum_call||{}),it.json.fum_items,it.json.fum_others,src):(it.json&&it.json.cure&&it.json.cure.skip)?{ok:false,text:null,why:it.json.cure.skip}:cureText(it.json);",
    "const __fd=!!(it.json&&it.json.fum_done);const __ts=!!(it.json&&it.json.cure&&it.json.cure.trial_only_skip);const reply=__fd?fumJoin2024(it.json.fum_first,cureText(it.json.fum_call||{}),it.json.fum_items,it.json.fum_others,src):(it.json&&it.json.cure&&it.json.cure.skip)?{ok:false,text:null,trial_only_skip:__ts,why:it.json.cure.skip}:cureText(it.json);"
  );

  // LIB[2927]: Send Back Build -> remove 'only openrouter has send-back route' block so all 7 providers work
  addLibOp(
    2927,
    'lib-sb-allow-all-fams',
    "if(j.fam!=='openrouter'){list.forEach(x=>not_sent.push({seat,rule:x.rule,item:x.item,why:'call family '+j.fam+' has no send-back route'}));continue;}",
    "if(!j||!j.body){list.forEach(x=>not_sent.push({seat,rule:x.rule,item:x.item,why:'call family '+(j&&j.fam)+' has no request body for send-back'}));continue;}"
  );

  // LIB[2958] & LIB[2959]: Send Back Build -> handle Gemini contents & messages uniformly + pass fam:j.fam
  addLibOp(
    2958,
    'lib-sb-gemini-body',
    "const body={...j.body,messages:[...j.body.messages,{role:'assistant',content:asst},{role:'user',content:msg+__agrTail(j.body.messages)}]};",
    "const body=Array.isArray(j.body.contents)?{...j.body,contents:[...j.body.contents,{role:'model',parts:[{text:asst}]},{role:'user',parts:[{text:msg+__agrTail(j.body.contents)}]}]}:{...j.body,messages:[...(j.body.messages||[]),{role:'assistant',content:asst},{role:'user',content:msg+__agrTail(j.body.messages)}]};"
  );
  addLibOp(
    2959,
    'lib-sb-pass-fam',
    "out.push({json:{sb_skip:false,seat,api_model:j.api_model,run_token:PB.run_token||null,",
    "out.push({json:{sb_skip:false,seat,fam:j.fam||'openrouter',api_model:j.api_model,run_token:PB.run_token||null,"
  );

  // LIB[2401] & LIB[2402]: Gate Build -> handle Gemini contents & messages uniformly + pass fam
  addLibOp(
    2401,
    'lib-gate-gemini-body',
    "const __b0=__sbOk?sb.body:j.body;const __a0=__sbOk?sbTxt:cureJText(p.verdict_raw,true);const body={...__b0,messages:[...__b0.messages,{role:'assistant',content:__a0},{role:'user',content:msg+__agrTail(__b0.messages)}]};",
    "const __b0=__sbOk?sb.body:j.body;const __a0=__sbOk?sbTxt:cureJText(p.verdict_raw,true);const body=Array.isArray(__b0.contents)?{...__b0,contents:[...__b0.contents,{role:'model',parts:[{text:__a0}]},{role:'user',parts:[{text:msg+__agrTail(__b0.contents)}]}]}:{...__b0,messages:[...(__b0.messages||[]),{role:'assistant',content:__a0},{role:'user',content:msg+__agrTail(__b0.messages)}]};"
  );
  addLibOp(
    2402,
    'lib-gate-pass-fam',
    "out.push({json:{gate_skip:false,seat,idx:i,api_model:(sb&&sb.api_model)||(j&&j.api_model)||(j&&j.body&&j.body.model)||null,",
    "out.push({json:{gate_skip:false,seat,idx:i,fam:(sb&&sb.fam)||(j&&j.fam)||'openrouter',api_model:(sb&&sb.api_model)||(j&&j.api_model)||(j&&j.body&&j.body.model)||null,"
  );

  // LIB[3489..3490]: Late Gate Build -> handle Gemini contents & messages uniformly + pass fam
  addLibOp(
    3489,
    'lib-late-gate-gemini',
    "const body={...g.body,messages:[...g.body.messages,{role:'assistant',content:txt},{role:'user',content:msg}]};",
    "const body=Array.isArray(g.body.contents)?{...g.body,contents:[...g.body.contents,{role:'model',parts:[{text:txt}]},{role:'user',parts:[{text:msg}]}]}:{...g.body,messages:[...(g.body.messages||[]),{role:'assistant',content:txt},{role:'user',content:msg}]};"
  );
  addLibOp(
    3490,
    'lib-late-gate-fam',
    "out.push({json:{lgs_send:true,seat:g.seat,ci,idx:g.idx,api_model:g.api_model||null,",
    "out.push({json:{lgs_send:true,seat:g.seat,ci,idx:g.idx,fam:g.fam||'openrouter',api_model:g.api_model||null,"
  );

  // LIB[3284] & LIB[3302..3304]: Lazy Accept read + Alternate Build & Early Alternate Build & R2 Alternate Build -> direct providers + Gemini + Anthropic 1h + unified __orc
  addLibOp(
    3284,
    'lib-alt-lazy-accept-read',
    "const __PALT=$('Init Seats').first().json.posture===true?$('Accept Final').first().json.acc:null;",
    "const __PALT=$('Init Seats').first().json.posture===true?((()=>{try{if($('Lazy Accept Early Alt Merge').isExecuted)return $('Lazy Accept Early Alt Merge').first().json.lazy_acc;}catch(e){}try{if($('Lazy Accept Reserve Merge').isExecuted)return $('Lazy Accept Reserve Merge').first().json.lazy_acc;}catch(e){}return $('Accept Final').first().json.acc;})()):null;"
  );
  addLibOp(
    3302,
    'lib-alt-build-fam-var',
    "const msgs=[{role:'system',content:SYS}].concat(__AA?POSTURE.head(__AA,false):[],[{role:'user',content:user}]);",
    "const __afam=a.fam||'openrouter';const msgs=[{role:'system',content:SYS}].concat(__AA?POSTURE.head(__AA,false):[],[{role:'user',content:user}]);"
  );
  addLibOp(
    3303,
    'lib-alt-build-direct-body',
    "const body=/^openai\\//.test(a.api_model)?{model:a.api_model,max_tokens:a.max_tokens,messages:msgs}:a.seat==='glm'?{model:a.api_model,max_tokens:a.max_tokens,messages:msgs}:a.seat==='qwen'?{model:a.api_model,max_tokens:a.max_tokens,messages:msgs,response_format:{type:'json_object'}}:/^xiaomi\\//.test(a.api_model)?{model:a.api_model,max_tokens:a.max_tokens,messages:msgs}:{model:a.api_model,max_tokens:a.max_tokens,messages:msgs};",
    "let body;if(__afam==='gemini'){body={systemInstruction:{parts:[{text:SYS}]},contents:(__AA?POSTURE.head(__AA,true):[]).concat([{role:'user',parts:[{text:user}]}]),generationConfig:{maxOutputTokens:a.max_tokens,temperature:0}};}else if(__afam==='anthropic'){body={model:a.api_model,max_tokens:a.max_tokens,system:[{type:'text',text:SYS,cache_control:{type:'ephemeral',ttl:'1h'}}],messages:(__AA?POSTURE.head(__AA,false):[]).concat([{role:'user',content:[{type:'text',text:user,cache_control:{type:'ephemeral',ttl:'1h'}}]}])};}else if(__afam==='openai'){body={model:a.api_model,max_completion_tokens:a.max_tokens,messages:msgs};}else if(__afam==='deepseek'){body={model:a.api_model,max_tokens:Math.max(a.max_tokens,65536),temperature:0,messages:msgs};}else if(__afam==='grok'){body={model:a.api_model,max_tokens:a.max_tokens,temperature:0,messages:msgs};}else if(__afam==='mimo'){body={model:a.api_model,max_tokens:Math.max(a.max_tokens,65536),messages:msgs};}else{body=a.seat==='qwen'?{model:a.api_model,max_tokens:a.max_tokens,messages:msgs,response_format:{type:'json_object'}}:{model:a.api_model,max_tokens:a.max_tokens,messages:msgs};}"
  );
  addLibOp(
    3304,
    'lib-alt-build-emit-fam',
    "out.push({json:{alt:{...base,seat:QA?a.seat+'_q'+(i+1):a.seat,pool_seat:a.seat,api_model:a.api_model,max_tokens:a.max_tokens,body:__orc(body,'openrouter',a.api_model,$('Init Seats').first().json.run_token+':alternate:'+a.seat),...(__AA?{posture:{status:__AA.status,placed:!!__AA.placed,lines:__AA.lines||{}}}:{})}}});",
    "out.push({json:{alt:{...base,seat:QA?a.seat+'_q'+(i+1):a.seat,pool_seat:a.seat,fam:__afam,api_model:a.api_model,max_tokens:a.max_tokens,body:__orc(body,__afam,a.api_model,$('Init Seats').first().json.run_token+':judge:'+a.seat),...(__AA?{posture:{status:__AA.status,placed:!!__AA.placed,lines:__AA.lines||{}}}:{})}}});"
  );

  // LIB[3457]: E-ONE gated off when e_one_enabled !== true
  addLibOp(
    3457,
    'lib-eone-flag-gate',
    "/* ASK 530 (record-only TRIAL, ruling 428): one E-ONE row per E-COL item and seat */try{const __e1=[];",
    "/* ASK 530 (record-only TRIAL, ruling 428): one E-ONE row per E-COL item and seat (gated by e_one_enabled in REV13) */try{if((($('Init Seats').first().json||{}).e_one_enabled)===true){const __e1=[];"
  );
  addLibOp(
    3457,
    'lib-eone-flag-gate-end',
    "}catch(__e530){}rows.push(...CODE);",
    "}}catch(__e530){}rows.push(...CODE);"
  );

  // LIB[3910]: Reread Build & Alt Reread Build & R2 Alt Reread Build -> single-line gate when reread_enabled !== true
  addLibOp(
    3910,
    'lib-reread-flag-gate',
    "const skip=(why,nc)=>[{json:{rr_skip:true,rr_why:why,not_checked:nc||[]}}];",
    "const skip=(why,nc)=>[{json:{rr_skip:true,rr_why:why,not_checked:nc||[]}}];try{let __is=null;try{__is=$('Init Seats').first().json;}catch(e){__is=($('Alternate Pass In').first().json.pass||{}).sa;}if(!__is||__is.reread_enabled!==true)return skip('E-REREAD gated off by reread_enabled=false (REV13 Option 1)',[]);}catch(e){}"
  );

  // LIB[3860..3880]: Panel Tokens / Salvage Tokens (__L, NODES, Gemini/Anthropic/DeepSeek add, LIB[3873] Math.max(0,...), Early Alt usageMetadata, __CL all direct nodes!)
  const NEW_DEBATER_DIRECT_NODES = [
    'D1 Call direct','C1 Call direct','D2 Call direct','C2 Call direct',
    'D3 Call direct','C3 Call direct','D4 Call direct','C4 Call direct',
    'C1B Call direct','D2B Call direct','C2B Call direct','D3B Call direct',
    'C3B Call direct','D4B Call direct','C4B Call direct','C3G Call direct','C4G Call direct'
  ];
  const NEW_JUDGE_DIRECT_NODES = [
    'Panel Reserve direct','Synthesis Call direct','Diagnostic Call direct','Verdict Call direct',
    'QR Answer D direct','QR Answer C direct','QR Follow D direct','QR Follow C direct',
    'Enforcer Batch Primer','Enforcer Batch Rest Direct openai','Enforcer Batch Rest Call openrouter',
    'Close Batch Primer','Close Batch Rest Direct openai','Close Batch Rest Call openrouter',
    'Lazy Accept SJ Call','Lazy Accept SJ Return Call',
    'Lazy Accept Reserve Call','Lazy Accept Reserve Return Call',
    'Lazy Accept Early Alt Call','Lazy Accept Early Alt Return Call','Lazy Accept Alt Call'
  ];
  const NEW_CHILD_DIRECT_NODES = ['R2 Lazy Accept Alt Call'];
  const ALL_NEW_MAIN_CALL_NODES = NEW_DEBATER_DIRECT_NODES.concat(NEW_JUDGE_DIRECT_NODES);

  const OLD_3860 = L[3860];
  const ADD_L_PAIRS = ALL_NEW_MAIN_CALL_NODES.map(n => `"${n}":()=>$('${n}')`)
    .concat(NEW_CHILD_DIRECT_NODES.map(n => `"${n}":()=>__A379('${n}')`))
    .join(',');
  if (!OLD_3860.endsWith('};')) throw new Error('Unexpected LIB[3860] tail: ' + OLD_3860.slice(-40));
  const TAIL_3860 = "\"R2 Alternate Cure Call openrouter\":()=>__A379('R2 Alternate Cure Call openrouter')};";
  addLibOp(
    3860,
    'lib-panel-tokens-L-extend',
    TAIL_3860,
    TAIL_3860.slice(0, -2) + ',' + ADD_L_PAIRS + '};'
  );

  addLibOp(
    3862,
    'lib-panel-tokens-NODES',
    'const NODES=["Panel Judge 2 openrouter", "Panel Judge 3 openrouter", "Panel Judge 1 openrouter", "Panel Reserve openrouter"];',
    'const NODES=["Panel Judge 2 openrouter", "Panel Judge 3 openrouter", "Panel Judge 1 openrouter", "Panel Reserve openrouter", "Panel Reserve direct"];'
  );

  // Add Anthropic (input_tokens) & DeepSeek (prompt_cache_hit_tokens) support in Panel Tokens add.i/o/w/r!
  addLibOp(
    3866,
    'lib-panel-tokens-add-anthropic-ds',
    "else if(j.usage){const u=j.usage;add.i+=Number(u.prompt_tokens)||0;add.o+=Number(u.completion_tokens)||0;add.w+=Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0;add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0;seen.push(n);}}",
    "else if(j.usage){const u=j.usage;if(u.input_tokens!==undefined){const xw=Number(u.cache_creation_input_tokens)||0,xr=Number(u.cache_read_input_tokens)||0;add.i+=(Number(u.input_tokens)||0)+xw+xr;add.o+=Number(u.output_tokens)||0;add.w+=xw;add.r+=xr;}else if(u.prompt_cache_hit_tokens!==undefined){add.i+=(Number(u.prompt_cache_miss_tokens)||0)+(Number(u.prompt_cache_hit_tokens)||0);add.o+=Number(u.completion_tokens)||0;add.r+=Number(u.prompt_cache_hit_tokens)||0;}else{add.i+=Number(u.prompt_tokens)||0;add.o+=Number(u.completion_tokens)||0;add.w+=Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0;add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0;}seen.push(n);}}"
  );
  addLibOp(
    3869,
    'lib-panel-tokens-cure-add-anthropic-ds',
    "else if(j.usage){const u=j.usage;add.i+=Number(u.prompt_tokens)||0;add.o+=Number(u.completion_tokens)||0;add.w+=Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0;add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0;seen.push(n);}}}",
    "else if(j.usage){const u=j.usage;if(u.input_tokens!==undefined){const xw=Number(u.cache_creation_input_tokens)||0,xr=Number(u.cache_read_input_tokens)||0;add.i+=(Number(u.input_tokens)||0)+xw+xr;add.o+=Number(u.output_tokens)||0;add.w+=xw;add.r+=xr;}else if(u.prompt_cache_hit_tokens!==undefined){add.i+=(Number(u.prompt_cache_miss_tokens)||0)+(Number(u.prompt_cache_hit_tokens)||0);add.o+=Number(u.completion_tokens)||0;add.r+=Number(u.prompt_cache_hit_tokens)||0;}else{add.i+=Number(u.prompt_tokens)||0;add.o+=Number(u.completion_tokens)||0;add.w+=Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0;add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0;}seen.push(n);}}}"
  );

  // Add 'anthropic' to Panel Cure Call list in LIB[3867] too
  addLibOp(
    3867,
    'lib-panel-tokens-cure-anthropic',
    "['deepseek','openai','gemini','grok','mimo','openrouter']",
    "['deepseek','openai','gemini','grok','mimo','openrouter','anthropic']"
  );

  // Register ALL new nodes in __CL (LIB[3870]) + static $() refs via __L / Panel Tokens node header!
  const EXTRA_CL = ALL_NEW_MAIN_CALL_NODES.map(n => `()=>$('${n}')`)
    .concat(NEW_CHILD_DIRECT_NODES.map(n => `()=>__A379('${n}')`))
    .join(',');
  addLibOp(
    3870,
    'lib-panel-tokens-CL-extend',
    "()=>__A379('R2 Alt Judge Enforcer Resend Call openrouter')];",
    "()=>__A379('R2 Alt Judge Enforcer Resend Call openrouter')," + EXTRA_CL + "];"
  );

  // LIB[3873]: Math.max(0, __N(g.promptTokenCount) - e.cr)
  addLibOp(
    3873,
    'lib-cu-gemini-clamp',
    "if(g){e.f='gemini';e.cr=__N(g.cachedContentTokenCount);e.i=__N(g.promptTokenCount)-e.cr;e.o=__N(g.candidatesTokenCount)+__N(g.thoughtsTokenCount);}",
    "if(g){e.f='gemini';e.cr=__N(g.cachedContentTokenCount);e.i=Math.max(0,__N(g.promptTokenCount)-e.cr);e.o=__N(g.candidatesTokenCount)+__N(g.thoughtsTokenCount);}"
  );

  // LIB[3880]: Get Early Alternate accept usageMetadata too!
  addLibOp(
    3880,
    'lib-cu-early-alt-gemini',
    "if(n==='Get Early Alternate'){j=(j.reply&&typeof j.reply==='object')?j.reply:{};if(!j.usage)return;}",
    "if(n==='Get Early Alternate'){j=(j.reply&&typeof j.reply==='object')?j.reply:{};if(!j.usage&&!j.usageMetadata)return;}"
  );

  // =========================================================================
  // 2. ENGINE CODE NODES: Init Seats, Resolve Seats, Build Synthesis,
  //    Build Diagnostic Prompt, Build Independent Verdict, Accept Build/Check/Return/Final,
  //    D1..C4 Build, D3B/D4B Build, Panel Build, Reserve Build, Panel Judges Prep,
  //    Panel Judge 1/2/3 openrouter, Panel Check, QR*, Panel Tokens, Salvage Tokens, Build Save Body
  // =========================================================================

  // Accept Build: support Lazy Accept (ask only top 3 seated primary panel candidates upfront when lazy_accept !== false)
  addNodeOp(
    'Accept Build',
    'accept-build-rev13',
    "const body=/^x-ai\\/|^google\\//.test(x.api_model)?{model:x.api_model,max_tokens:mt,temperature:0,messages:m}:/^xiaomi\\//.test(x.api_model)?{model:x.api_model,max_tokens:Math.max(mt,65536),messages:m}:{model:x.api_model,max_tokens:mt,messages:m};\n" +
    " out.push({json:{acc:{seat:s,role:'judge',api_model:x.api_model,fam:'openrouter',body:__orc(body,x.api_model,$execution.id+':accept:'+s)},ds}});}\n" +
    "if(!out.length)throw new Error('FAIL-CLOSED: Accept Build: no openrouter judge seat to ask.'+RT);\n" +
    "out.forEach(o=>{o.json.ds=ds;});\nreturn out;",
    "const __p=String(x.provider||'').trim().toLowerCase();\n" +
    " const fam=__p==='google'?'gemini':(__p==='xai'||__p==='x-ai')?'grok':__p==='xiaomi'?'mimo':(__p==='openai'||__p==='anthropic'||__p==='deepseek')?__p:'openrouter';\n" +
    " const body=/^x-ai\\/|^google\\//.test(x.api_model)?{model:x.api_model,max_tokens:mt,temperature:0,messages:m}:/^xiaomi\\//.test(x.api_model)?{model:x.api_model,max_tokens:Math.max(mt,65536),messages:m}:{model:x.api_model,max_tokens:mt,messages:m};\n" +
    " out.push({json:{acc:{seat:s,role:'judge',api_model:x.api_model,fam,body:__orc(body,x.api_model,$execution.id+':accept:'+s)},ds}});}\n" +
    "if(!out.length)throw new Error('FAIL-CLOSED: Accept Build: no judge seat to ask.'+RT);\n" +
    "const __lazy=(__B.lazy_accept!==false);\n" +
    "let ask=out;\n" +
    "if(__lazy){\n" +
    " const __altSet=new Set(__JO.alternate||[]);\n" +
    " const __moved=new Set(Object.values(M).filter(r=>r&&r.seat&&r.jfl_move===true).map(r=>r.seat));\n" +
    " const __ord=out.filter(o=>!__moved.has(o.json.acc.seat)&&!__altSet.has(o.json.acc.seat))\n" +
    "   .concat(out.filter(o=>__moved.has(o.json.acc.seat)&&!__altSet.has(o.json.acc.seat)))\n" +
    "   .concat(out.filter(o=>__altSet.has(o.json.acc.seat)));\n" +
    " ask=__ord.slice(0,3);\n" +
    "}\n" +
    "ask.forEach(o=>{o.json.ds=ds;o.json.lazy_accept=__lazy;});\nreturn ask;"
  );

  // Accept Return Build: allow all 7 families (not only fam==='openrouter') and preserve fam
  addNodeOp(
    'Accept Return Build',
    'accept-return-all-fams',
    "const out=A.ret.filter(i=>A.seats[i].fam==='openrouter').map(i=>{const s=A.seats[i];const body=JSON.parse(JSON.stringify(all[i].body));\n body.messages=body.messages.concat([{role:'assistant',content:s.first.text},{role:'user',content:POSTURE.RET(s.first.faults)}]);\n return {json:{acc:{idx:i,seat:s.seat,body}}};});",
    "const out=A.ret.filter(i=>i>=0&&A.seats[i]&&all[i]&&all[i].body).map(i=>{const s=A.seats[i];const body=JSON.parse(JSON.stringify(all[i].body));\n body.messages=body.messages.concat([{role:'assistant',content:s.first.text},{role:'user',content:POSTURE.RET(s.first.faults)}]);\n return {json:{acc:{idx:i,seat:s.seat,fam:s.fam,api_model:s.api_model,body}}};});"
  );

  // Init Seats: Pillar C flags + multi-provider judge support via Accept Models / model_config_jfl
  addNodeOp(
    'Init Seats',
    'init-seats-jfam-and-flags',
    "const JFAM_I={deepseek:'deepseek',gemini:'openrouter',grok:'openrouter',chatgpt:'openrouter',mimo:'openrouter',glm:'openrouter',alt_minimax31:'openrouter',qwen:'openrouter',sol:'openrouter',sol62:'openrouter',luna:'openrouter',argon:'openrouter',hydrogen:'openrouter',neon:'openrouter'/* ASK 623 */,spark:'openrouter',ernie:'openrouter',ember:'openrouter',glm_legal:'openrouter',qwen4max:'openrouter',hy4:'openrouter',hy4_flash:'openrouter',sonnet:'openrouter',opus:'openrouter'};",
    "const __DBFAM=p=>{p=String(p||'').trim().toLowerCase();return p==='google'?'gemini':(p==='xai'||p==='x-ai')?'grok':p==='xiaomi'?'mimo':(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter';};\nconst __MPROV={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)__MPROV[x.seat]=__DBFAM(x.provider);});}catch(e){}\nconst JFAM_I=new Proxy(__MPROV,{get:(t,k)=>k in t?t[k]:'openrouter'});"
  );

  addNodeOp(
    'Init Seats',
    'init-seats-alt-order-direct',
    "const ALT_ORDER=pfree.slice(3).filter(        s=>(JFAM_I[s]==='openrouter'||__d(s,'not an OpenRouter seat'))&&(s!=='mimo'||__d(s,'mimo is never an alternate'))&&(JUDGE_TIME_REMOVED.indexOf(s)<0||__d(s,'removed for judge time')));",
    "const ALT_ORDER=pfree.slice(3).filter(        s=>(['openai','gemini','grok','mimo','openrouter','anthropic'].includes(JFAM_I[s])||__d(s,'not a judge seat'))&&(s!=='mimo'||__d(s,'mimo is never an alternate'))&&(JUDGE_TIME_REMOVED.indexOf(s)<0||__d(s,'removed for judge time')));"
  );

  addNodeOp(
    'Init Seats',
    'init-seats-option1-flags',
    "...((RG!==null?b.question_trial===true:b.question_trial!==false)?{question_trial:true}:{}),...(((RG!==null?b.question_trial===true:b.question_trial!==false)&&b.qr_follow!==false)?{qr_follow:true}:{})",
    "...((b.question_trial===true||b.qr_enabled===true)?{question_trial:true,qr_enabled:true}:{question_trial:false,qr_enabled:false}),...(((b.question_trial===true||b.qr_enabled===true)&&b.qr_follow===true)?{qr_follow:true}:{qr_follow:false}),ply_resend:(b.ply_resend===true),cure_trial_resend:(b.cure_trial_resend===true),lazy_accept:(b.lazy_accept!==false),reread_enabled:(b.reread_enabled===true),e_one_enabled:(b.e_one_enabled===true)"
  );

  // Resolve Seats: derive fam from M[k].provider (live Supabase model_config_jfl), allow direct seats on panel/reserve/alternates, expose synthesis seat (deepseek_debate) & enforcer.fam
  addNodeOp(
    'Resolve Seats',
    'resolve-seats-rev13',
    "const seatModel=s=>{const x=need(s.mc_seat);const dir=/^anthropic\\//.test(String(x.api_model));if(dir&&!__AOK(__AID(x.api_model)))fail('VALIDATION: seat \"'+s.mc_seat+'\" api_model \"'+x.api_model+'\" maps to the direct Anthropic id \"'+__AID(x.api_model)+'\", which is not a known form (claude-<opus|sonnet|fable|mythos>-<n>[-<n>]); no call made.');const f=dir?'anthropic':s.fam;return {...s,fam:f,...(dir?{direct_model:__AID(x.api_model),via_engine_fam:s.fam}:{}),model:x.api_model,tok:tok(f,Number(x.max_tokens))};};\n" +
    "const D=seatModel(S.defender);const C=seatModel(S.challenger);\n" +
    "const enf=need('luna');const ds=M['deepseek']||enf;  \n" +
    "const JFAM={deepseek:'deepseek',gemini:'openrouter',grok:'openrouter',chatgpt:'openrouter',mimo:'openrouter',glm:'openrouter',alt_minimax31:'openrouter',qwen:'openrouter',sol:'openrouter',sol62:'openrouter',luna:'openrouter',argon:'openrouter',hydrogen:'openrouter',neon:'openrouter'/* ASK 623 */,spark:'openrouter',ernie:'openrouter',ember:'openrouter',glm_legal:'openrouter',qwen4max:'openrouter',hy4:'openrouter',hy4_flash:'openrouter',sonnet:'openrouter',opus:'openrouter'};",
    "const __dbFam=p=>{p=String(p||'').trim().toLowerCase();return p==='google'?'gemini':(p==='xai'||p==='x-ai')?'grok':p==='xiaomi'?'mimo':(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter';};\n" +
    "const seatModel=s=>{const x=need(s.mc_seat);const f=__dbFam(x.provider);if(f==='anthropic'&&/^anthropic\\//.test(String(x.api_model))&&!__AOK(__AID(x.api_model)))fail('VALIDATION: seat \"'+s.mc_seat+'\" api_model \"'+x.api_model+'\" maps to the direct Anthropic id \"'+__AID(x.api_model)+'\", which is not a known form (claude-<opus|sonnet|fable|mythos>-<n>[-<n>]); no call made.');return {...s,fam:f,...(f==='anthropic'?{direct_model:__AID(x.api_model),via_engine_fam:s.fam}:{}),model:x.api_model,tok:tok(f,Number(x.max_tokens))};};\n" +
    "const D=seatModel(S.defender);const C=seatModel(S.challenger);\n" +
    "const enf=need('luna');const __synRow=M['deepseek_debate']||{api_model:'deepseek-flash',max_tokens:64000,provider:'deepseek',family:'deepseek'};const ds=M['deepseek']||__synRow;\n" +
    "const JFAM=Object.fromEntries(Object.keys(M).map(k=>[k,__dbFam(M[k].provider)]));"
  );

  addNodeOp(
    'Resolve Seats',
    'resolve-seats-ef608-and-alternates',
    "const __EF608=(()=>{const fo=k=>{const x=M[k];return x&&x.family?String(x.family).trim().toLowerCase():'';};if(debFam.indexOf(fo('luna'))<0)return {seat:'luna',x:enf};const k='glm';const x=M[k];const why='luna is of family '+fo('luna')+', which debates in this debate';if(!x||!x.api_model||!(Number(x.max_tokens)>0)||JFAM[k]!=='openrouter')fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'\" has no active OpenRouter model_config row with api_model and max_tokens (ASK 608).');if(!fo(k)||debFam.indexOf(fo(k))>=0)fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'\" is of family '+(fo(k)||'(none)')+', which may not enforce here (ASK 608).');if([...(S.panel_order||[]),S.panel_reserve,S.single_judge].indexOf(k)>=0)fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'\" is seated as a judge in this run (ASK 608).');return {seat:k,x,barred:why};})(); /* ASK 608: ruling 537, the enforcer is never of a debater's family; luna stays unless barred, else the operator's backup seat */\n" +
    "if(__EF608.barred)$execution.customData.set('enforcer_seat',__EF608.seat); /* ASK 608 */\n" +
    "const alternates=(S.alt_order||[]).filter(k=>JFAM[k]==='openrouter'&&M[k]&&M[k].api_model&&Number(M[k].max_tokens)>0).map(k=>({seat:k,fam:'openrouter',api_model:M[k].api_model,max_tokens:Math.max(Number(M[k].max_tokens)||0,4000),family:famOf(k)})).filter(a=>(a.family==='anthropic'&&debFam.every(f=>f==='anthropic'))||debFam.indexOf(a.family)<0).filter(a=>!__SM601(a.api_model)).filter(a=>a.seat!==__EF608.seat);",
    "const __EF608=(()=>{const fo=k=>{const x=M[k];return x&&x.family?String(x.family).trim().toLowerCase():'';};if(debFam.indexOf(fo('luna'))<0)return {seat:'luna',fam:__dbFam(enf.provider),x:enf};const k='glm';const x=M[k];const why='luna is of family '+fo('luna')+', which debates in this debate';if(!x||!x.api_model||!(Number(x.max_tokens)>0))fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'\" has no active model_config row with api_model and max_tokens (ASK 608).');if(!fo(k)||debFam.indexOf(fo(k))>=0)fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'\" is of family '+(fo(k)||'(none)')+', which may not enforce here (ASK 608).');if([...(S.panel_order||[]),S.panel_reserve,S.single_judge].indexOf(k)>=0)fail('ENFORCER: '+why+', and the backup enforcer seat \"'+k+'\" is seated as a judge in this run (ASK 608).');return {seat:k,fam:__dbFam(x.provider),x,barred:why};})(); /* ASK 608: ruling 537, the enforcer is never of a debater's family; luna stays unless barred, else the operator's backup seat */\n" +
    "if(__EF608.barred)$execution.customData.set('enforcer_seat',__EF608.seat); /* ASK 608 */\n" +
    "const alternates=(S.alt_order||[]).filter(k=>M[k]&&M[k].api_model&&Number(M[k].max_tokens)>0).map(k=>({seat:k,fam:JFAM[k]||'openrouter',api_model:M[k].api_model,max_tokens:Math.max(Number(M[k].max_tokens)||0,4000),family:famOf(k)})).filter(a=>(a.family==='anthropic'&&debFam.every(f=>f==='anthropic'))||debFam.indexOf(a.family)<0).filter(a=>!__SM601(a.api_model)).filter(a=>a.seat!==__EF608.seat);"
  );

  addNodeOp(
    'Resolve Seats',
    'resolve-seats-output-syn-and-enf',
    "return [{json:{run_token:TOK,defender:D,challenger:C,deepseek:{api_model:ds.api_model,max_tokens:Number(ds.max_tokens)},enforcer:{seat:__EF608.seat,api_model:__EF608.x.api_model,max_tokens:Number(__EF608.x.max_tokens)},",
    "const synthesis={seat:'deepseek_debate',fam:__dbFam(__synRow.provider||'deepseek'),api_model:__synRow.api_model||'deepseek-flash',max_tokens:Math.max(Number(__synRow.max_tokens)||0,20000)};\nreturn [{json:{run_token:TOK,defender:D,challenger:C,deepseek:{api_model:ds.api_model,max_tokens:Number(ds.max_tokens)},synthesis,enforcer:{seat:__EF608.seat,fam:__EF608.fam,api_model:__EF608.x.api_model,max_tokens:Number(__EF608.x.max_tokens)},",
  );

  // Pillar B: Build Synthesis ALWAYS routes direct to deepseek ('deepseek-flash') via DeepSeek Key!
  addNodeOp(
    'Build Synthesis',
    'build-synthesis-deepseek-direct',
    "const __JFAM2={deepseek:'deepseek',gemini:'openrouter',grok:'openrouter',chatgpt:'openrouter',mimo:'openrouter',glm:'openrouter',alt_minimax31:'openrouter',qwen:'openrouter',sol:'openrouter',sol62:'openrouter',luna:'openrouter',hydrogen:'openrouter',neon:'openrouter'/* ASK 623 */,argon:'openrouter',spark:'openrouter',ernie:'openrouter',ember:'openrouter',glm_legal:'openrouter',qwen4max:'openrouter',hy4:'openrouter',hy4_flash:'openrouter',sonnet:'openrouter'};  \n" +
    "const __sj2=__S2.single_judge;const __fam2=__JFAM2[__sj2];\n" +
    "if(!__fam2)throw new Error('ORACLE_DEBATE_V1 Build Synthesis refused: single_judge \"'+__sj2+'\" has no family map.'+__RT2);\n" +
    "const __M2={};$('Fetch Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)__M2[x.seat]=x;});\n" +
    "const __row2=__M2[__sj2];\n" +
    "if(!__row2||!__row2.api_model)throw new Error('ORACLE_DEBATE_V1 Build Synthesis refused: single_judge \"'+__sj2+'\" has no ACTIVE model_config row with api_model.'+__RT2);\n" +
    "const __model2=__row2.api_model;const __base2=Math.max(Number(__row2.max_tokens)||0,20000);\n" +
    "const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5};const __jidx2=__JIDX2[__fam2];",
    "const __synSeat=$('Resolve Seats').first().json.synthesis||{seat:'deepseek_debate',fam:'deepseek',api_model:'deepseek-flash',max_tokens:64000};\n" +
    "const __sj2=__S2.single_judge||'deepseek_debate';\n" +
    "const __M2={};$('Fetch Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)__M2[x.seat]=x;});\n" +
    "const __rowSyn=__M2['deepseek_debate']||{};\n" +
    "const __pSyn=String(__rowSyn.provider||__synSeat.fam||'deepseek').trim().toLowerCase();\n" +
    "const __fam2=__pSyn==='openrouter'?'openrouter':'deepseek';\n" +
    "const __model2=__fam2==='deepseek'?(__rowSyn.api_model||__synSeat.api_model||'deepseek-flash'):(__rowSyn.api_model||'deepseek/deepseek-v4.1-flash-1017');\n" +
    "const __base2=Math.max(Number(__rowSyn.max_tokens||__synSeat.max_tokens)||0,20000);\n" +
    "const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};const __jidx2=__JIDX2[__fam2];"
  );
  addNodeOp(
    'Build Synthesis',
    'build-synthesis-out-fam',
    "__out[__bf]=__orc(__nb,__fam2,__model2,__S2.run_token+':synthesis:'+__sj2);__out.jidx=__jidx2;__out.judge_model=__model2;",
    "__out[__bf]=__orc(__nb,__fam2,__model2,__S2.run_token+':synthesis:deepseek_debate');__out.jidx=__jidx2;__out.fam=__fam2;__out.judge_model=__model2;"
  );

  // Build Diagnostic Prompt & Build Independent Verdict: dynamic provider map + 7-output JIDX + fam field + Lazy Accept SJ read
  for (const [bName, minTok] of [
    ['Build Diagnostic Prompt', '6000'],
    ['Build Independent Verdict', '8000']
  ]) {
    const code = nodeByName[bName].parameters.jsCode;
    if (code.includes("const __JFAM2=")) {
      addNodeOp(
        bName,
        `${bName}-jfam-dyn`,
        "const __JFAM2={deepseek:'deepseek',gemini:'openrouter',grok:'openrouter',chatgpt:'openrouter',mimo:'openrouter',glm:'openrouter',alt_minimax31:'openrouter',qwen:'openrouter',sol:'openrouter',sol62:'openrouter',luna:'openrouter',hydrogen:'openrouter',neon:'openrouter'/* ASK 623 */,argon:'openrouter',spark:'openrouter',ernie:'openrouter',ember:'openrouter',glm_legal:'openrouter',qwen4max:'openrouter',hy4:'openrouter',hy4_flash:'openrouter',sonnet:'openrouter'};  \n" +
        `const __sj2=__S2.single_judge;const __fam2=__JFAM2[__sj2];\n` +
        `if(!__fam2)throw new Error('ORACLE_DEBATE_V1 ${bName} refused: single_judge "'+__sj2+'" has no family map.'+__RT2);\n` +
        `const __M2={};$('Fetch Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)__M2[x.seat]=x;});\n` +
        `const __row2=__M2[__sj2];\n` +
        `if(!__row2||!__row2.api_model)throw new Error('ORACLE_DEBATE_V1 ${bName} refused: single_judge "'+__sj2+'" has no ACTIVE model_config row with api_model.'+__RT2);\n` +
        `const __model2=__row2.api_model;const __base2=Math.max(Number(__row2.max_tokens)||0,${minTok});\n` +
        `const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5};const __jidx2=__JIDX2[__fam2];`,
        "const __dbFam2=p=>{p=String(p||'').trim().toLowerCase();return p==='google'?'gemini':(p==='xai'||p==='x-ai')?'grok':p==='xiaomi'?'mimo':(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter';};\n" +
        "const __M2={};$('Fetch Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)__M2[x.seat]=x;});\n" +
        "const __sj2=__S2.single_judge;\n" +
        "const __row2=__M2[__sj2];\n" +
        `if(!__row2||!__row2.api_model)throw new Error('ORACLE_DEBATE_V1 ${bName} refused: single_judge "'+__sj2+'" has no ACTIVE model_config row with api_model.'+__RT2);\n` +
        "const __fam2=__dbFam2(__row2.provider);\n" +
        `const __model2=__row2.api_model;const __base2=Math.max(Number(__row2.max_tokens)||0,${minTok});\n` +
        "const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};const __jidx2=__JIDX2[__fam2];"
      );
      addNodeOp(
        bName,
        `${bName}-out-fam`,
        `__out.jidx=__jidx2;__out.judge_model=__model2;`,
        `__out.jidx=__jidx2;__out.fam=__fam2;__out.judge_model=__model2;`
      );
    }
  }

  // Unified OpenRouter __orc updater for Code nodes
  const NEW_ORC_CODE =
    "const __orc=(b,fam,model,key)=>{if(fam!=='openrouter'||!b||!Array.isArray(b.messages))return b;const o={...b,session_id:String(key).slice(0,128)};if(/^xiaomi\\/mimo-v2\\.6-pro$/.test(String(model)))o.max_tokens=131072;if(/^(?:meta|qwen|google|anthropic)\\//.test(String(model))){let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;}});let marks=0;o.messages=o.messages.map((m,i)=>{if(!m)return m;if(m.role==='system'&&typeof m.content==='string'&&m.content.length>0&&marks<4){marks++;return {role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'}}]};}if(i===k&&typeof m.content==='string'&&marks<4){marks++;return {role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'}}]};}return m;});}return o;};";

  const OLD_ORC_DEBATER =
    "const __orc=(b,fam,model,key)=>{if(fam!=='openrouter'||!b||!Array.isArray(b.messages))return b;const o={...b,session_id:String(key).slice(0,128)};if(/^(?:google|qwen)\\//.test(String(model)))o.messages=b.messages.map(m=>m.role==='system'&&typeof m.content==='string'?{role:'system',content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'}}]}:m);return o;};";

  // Unified multi-turn history helper for D3, C3, D4, C4 (supports ALL debaters including Gemini native contents + OpenAI/Anthropic/Grok/DeepSeek/MiMo/OpenRouter!)
  const NEW_ZH_FN =
    "const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\\n'):'';if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:txt(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};";

  // Helper to strip old cache_control marks & enforce <= 4 total Anthropic breakpoints across system (up to 2) + messages (at most 1 prior + optional final)
  const ANTH_MK_R123 =
    "const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};";
  const ANTH_MK_R4 =
    "const __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-2;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};";

  // Debater builds D1..C4: Anthropic 5m (not 1h!), C2 __mk fix, C3 __mk restore, D4/C4 no user-turn write on final round, __ZH all providers, unified __orc
  for (const r of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
    const bName = `${r} Build`;
    const isR4 = r === 'D4' || r === 'C4';
    const targetMk = isR4 ? ANTH_MK_R4 : ANTH_MK_R123;

    addNodeOp(bName, `${r}-unified-orc`, OLD_ORC_DEBATER, NEW_ORC_CODE);
    addNodeOp(
      bName,
      `${r}-anthropic-5m`,
      "const __cc={type:'ephemeral',ttl:'1h'};",
      "const __cc={type:'ephemeral'};"
    );

    if (r === 'C2') {
      addNodeOp(
        bName,
        'C2-fix-mk-last',
        "const __mk=m=>m.map((x,k)=>k===0&&typeof x.content==='string'?{role:x.role,content:[{type:'text',text:x.content,cache_control:__cc}]}:x);",
        targetMk
      );
    } else if (r === 'D1' || r === 'C1' || r === 'D2' || r === 'D3' || r === 'D4') {
      addNodeOp(
        bName,
        `${r}-mk-update`,
        "const __mk=m=>m.map((x,k)=>k===m.length-1&&typeof x.content==='string'?{role:x.role,content:[{type:'text',text:x.content,cache_control:__cc}]}:x);",
        targetMk
      );
    } else if (r === 'C3' || r === 'C4') {
      addNodeOp(
        bName,
        `${r}-mk-restore`,
        "const bodyFor=(fam,model,tok,sys,msgs)=>{\n if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:msgs,diagnostics:{previous_message_id:__DPREV}};",
        targetMk + "\nconst bodyFor=(fam,model,tok,sys,msgs)=>{\n if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};"
      );
    }

    if (r === 'D3' || r === 'D4') {
      addNodeOp(
        bName,
        `${r}-zh-all-providers`,
        "const __ZH=(side,prev,seat,ms)=>{if(!(seat&&seat.fam==='openrouter'&&/^(?:z-ai|qwen)\\//.test(String(seat.model||''))))return ms;try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;  if(!pb||!Array.isArray(pb.messages)||typeof raw!=='string'||!raw)return ms;return pb.messages.filter(m=>m&&m.role!=='system').concat([{role:'assistant',content:raw}],ms);}catch(e){return ms;}};",
        NEW_ZH_FN
      );
    } else if (r === 'C3' || r === 'C4') {
      addNodeOp(
        bName,
        `${r}-zh-all-providers`,
        "const __ZH=(side,prev,seat,ms)=>{if(!(seat&&seat.fam==='openrouter'&&/^z-ai\\//.test(String(seat.model||''))))return ms;try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;  if(!pb||!Array.isArray(pb.messages)||typeof raw!=='string'||!raw)return ms;return pb.messages.filter(m=>m&&m.role!=='system').concat([{role:'assistant',content:raw}],ms);}catch(e){return ms;}};",
        NEW_ZH_FN
      );
    }
  }

  // D3B Build & D4B Build: gate ASK 654 PLY-only full-round regeneration by Init Seats ply_resend flag while logging PLY telemetry
  addNodeOp(
    'D3B Build',
    'd3b-ply-resend-gate',
    "if(c.pass&&!__ln&&!__pn)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);\n" +
    "if(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);\n" +
    "if(!B||!B.body)return pass('no call to continue',c);\n" +
    "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),__pn?PLY.note(__ply.items):''].filter(Boolean).join('\\n\\n');",
    "const __plyResend=(($('Init Seats').first().json||{}).ply_resend===true);\n" +
    "if(c.pass&&!__ln&&(!__pn||!__plyResend))return pass((__pn?'ASK 654 PLY telemetry only (ply_resend=false)':(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested')),c);\n" +
    "if(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);\n" +
    "if(!B||!B.body)return pass('no call to continue',c);\n" +
    "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),(__pn&&__plyResend)?PLY.note(__ply.items):''].filter(Boolean).join('\\n\\n');"
  );

  addNodeOp(
    'D4B Build',
    'd4b-ply-resend-gate',
    "if(c.pass&&!__ln&&!__un.length&&!__pn)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);\n" +
    "if(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);\n" +
    "if(!B||!B.body)return pass('no call to continue',c);\n" +
    "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),__un.length?'PRESSED VERSES WITH NO ANSWER LINE -- computed by the system, not by a model: the challenger carried these verses under PRESSED WITH in its rounds 1 to 3, and your close has no ANSWER line for them ('+__un.length+'): '+__un.join('; ')+'.\\nWrite your whole close again, the same case, with one ANSWER line for each of them in the ANSWER form your instructions give. Return the whole round; this is the only request of its kind.':'',__pn?PLY.note(__ply.items):''].filter(Boolean).join('\\n\\n');",
    "const __plyResend=(($('Init Seats').first().json||{}).ply_resend===true);\n" +
    "if(c.pass&&!__ln&&!__un.length&&(!__pn||!__plyResend))return pass((__pn?'ASK 654 PLY telemetry only (ply_resend=false)':(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested')),c);\n" +
    "if(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);\n" +
    "if(!B||!B.body)return pass('no call to continue',c);\n" +
    "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),__un.length?'PRESSED VERSES WITH NO ANSWER LINE -- computed by the system, not by a model: the challenger carried these verses under PRESSED WITH in its rounds 1 to 3, and your close has no ANSWER line for them ('+__un.length+'): '+__un.join('; ')+'.\\nWrite your whole close again, the same case, with one ANSWER line for each of them in the ANSWER form your instructions give. Return the whole round; this is the only request of its kind.':'',(__pn&&__plyResend)?PLY.note(__ply.items):''].filter(Boolean).join('\\n\\n');"
  );

  // Panel Build & Reserve Build: 7-provider JIDX, Anthropic 1h cache on shared SYS+POSTURE+TRANSCRIPT, unified __orc
  addNodeOp(
    'Panel Build',
    'panel-build-7fams-anthropic-1h',
    "const JIDX={openai:0,gemini:1,grok:2,mimo:3,openrouter:4};const JIDX0={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5};",
    "const JIDX={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};const JIDX0=JIDX;"
  );
  addNodeOp(
    'Panel Build',
    'panel-build-orc',
    "const __orc=(b,fam,model,key)=>{if(fam!=='openrouter'||!b||!Array.isArray(b.messages))return b;const o={...b,session_id:String(key).slice(0,128)};if(/^xiaomi\\/mimo-v2\\.6-pro$/.test(String(model))){o.max_tokens=131072;}  if(/^(?:google|qwen)\\//.test(String(model)))o.messages=b.messages.map(m=>m.role==='system'&&typeof m.content==='string'?{role:'system',content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'}}]}:m);return o;};",
    NEW_ORC_CODE
  );
  addNodeOp(
    'Panel Build',
    'panel-build-anthropic-branch',
    "if(j.fam==='gemini')body={systemInstruction:{parts:[{text:SYS}]},contents:__PH(j.seat,true).concat([{role:'user',parts:[{text:user}]}]),generationConfig:{maxOutputTokens:j.max_tokens,temperature:0}};\n" +
    " else{const m=[{role:'system',content:SYS}].concat(__PH(j.seat,false),[{role:'user',content:user}]);\n" +
    "  if(j.fam==='deepseek')body={model:j.api_model,max_tokens:Math.max(j.max_tokens,65536),temperature:0,messages:m};",
    "if(j.fam==='gemini')body={systemInstruction:{parts:[{text:SYS}]},contents:__PH(j.seat,true).concat([{role:'user',parts:[{text:user}]}]),generationConfig:{maxOutputTokens:j.max_tokens,temperature:0}};\n" +
    " else if(j.fam==='anthropic')body={model:j.api_model,max_tokens:j.max_tokens,system:[{type:'text',text:SYS,cache_control:{type:'ephemeral',ttl:'1h'}}],messages:__PH(j.seat,false).concat([{role:'user',content:[{type:'text',text:user,cache_control:{type:'ephemeral',ttl:'1h'}}]}])};\n" +
    " else{const m=[{role:'system',content:SYS}].concat(__PH(j.seat,false),[{role:'user',content:user}]);\n" +
    "  if(j.fam==='deepseek')body={model:j.api_model,max_tokens:Math.max(j.max_tokens,65536),temperature:0,messages:m};"
  );
  addNodeOp(
    'Panel Build',
    'panel-build-cache-key',
    "body:__orc(body,j.fam,j.api_model,TOK+':panel:'+j.seat)",
    "body:__orc(body,j.fam,j.api_model,TOK+':judge:'+j.seat)"
  );

  // Reserve Build: 7-provider JIDX0, Anthropic 1h, unified __orc, direct reserve cache key
  addNodeOp(
    'Reserve Build',
    'reserve-build-7fams',
    "const JIDX0={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5};",
    "const JIDX0={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};"
  );
  addNodeOp(
    'Reserve Build',
    'reserve-build-orc',
    "const __orc=(b,fam,model,key)=>{if(fam!=='openrouter'||!b||!Array.isArray(b.messages))return b;const o={...b,session_id:String(key).slice(0,128)};if(/^xiaomi\\/mimo-v2\\.6-pro$/.test(String(model))){o.max_tokens=131072;}  if(/^(?:google|qwen)\\//.test(String(model)))o.messages=b.messages.map(m=>m.role==='system'&&typeof m.content==='string'?{role:'system',content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'}}]}:m);return o;};",
    NEW_ORC_CODE
  );
  addNodeOp(
    'Reserve Build',
    'reserve-build-anthropic-branch',
    "if(j.fam==='gemini')body={systemInstruction:{parts:[{text:SYS}]},contents:__RH(true).concat([{role:'user',parts:[{text:user}]}]),generationConfig:{maxOutputTokens:j.max_tokens,temperature:0}};\n" +
    "else{const m=[{role:'system',content:SYS}].concat(__RH(false),[{role:'user',content:user}]);\n" +
    " if(j.fam==='deepseek')body={model:j.api_model,max_tokens:Math.max(j.max_tokens,65536),temperature:0,messages:m};",
    "if(j.fam==='gemini')body={systemInstruction:{parts:[{text:SYS}]},contents:__RH(true).concat([{role:'user',parts:[{text:user}]}]),generationConfig:{maxOutputTokens:j.max_tokens,temperature:0}};\n" +
    "else if(j.fam==='anthropic')body={model:j.api_model,max_tokens:j.max_tokens,system:[{type:'text',text:SYS,cache_control:{type:'ephemeral',ttl:'1h'}}],messages:__RH(false).concat([{role:'user',content:[{type:'text',text:user,cache_control:{type:'ephemeral',ttl:'1h'}}]}])};\n" +
    "else{const m=[{role:'system',content:SYS}].concat(__RH(false),[{role:'user',content:user}]);\n" +
    " if(j.fam==='deepseek')body={model:j.api_model,max_tokens:Math.max(j.max_tokens,65536),temperature:0,messages:m};"
  );
  addNodeOp(
    'Reserve Build',
    'reserve-build-cache-key',
    "body:__orc(body,j.fam,j.api_model,TOK+':reserve:'+j.seat)",
    "body:__orc(body,j.fam,j.api_model,TOK+':judge:'+j.seat)"
  );

  // Panel Judges Prep & Panel Judge 1..3 openrouter: 7-provider P1=P23=['deepseek','openai','gemini','grok','mimo','openrouter','anthropic']
  addNodeOp(
    'Panel Judges Prep',
    'pjp-7-providers',
    'const P1=["deepseek","openai","gemini","grok","mimo","openrouter"],P23=["openai","gemini","grok","mimo","openrouter"];\n' +
    'const PB=$(\'Panel Build\').first().json;\n' +
    'const out=[];const nonce=(()=>{let z=\'\';for(let i=0;i<4;i++)z+=Math.random().toString(36).slice(2,10);return \'ppj-\'+$execution.id+\'-\'+z;})();  const t0=Date.now();\n' +
    'for(const k of [1,2,3]){const jd=(PB.judges||[])[k-1]||{};const ix=k===1?jd.jidx0:jd.jidx;const L=k===1?P1:P23;const provider=L[ix];\n' +
    ' if(!provider)throw new Error(\'FAIL-CLOSED: pkgPPJ judge \'+k+\' route index \'+ix+\' has no provider\');\n' +
    ' /* ASK 611: the body is built at the send (Panel Judges Parallel), by these same steps */\n\n' +
    ' out.push({json:{ppj_slot:k,ppj_provider:provider,seat:jd.seat,api_model:PB.judges[k-1].api_model,conv_id:"odv1-" + $execution.id,ppj_nonce:nonce,ppj_t0:t0}});}',
    'const PALL=["deepseek","openai","gemini","grok","mimo","openrouter","anthropic"];\n' +
    'const PB=$(\'Panel Build\').first().json;\n' +
    'const out=[];const nonce=(()=>{let z=\'\';for(let i=0;i<4;i++)z+=Math.random().toString(36).slice(2,10);return \'ppj-\'+$execution.id+\'-\'+z;})();  const t0=Date.now();\n' +
    'for(const k of [1,2,3]){const jd=(PB.judges||[])[k-1]||{};const ix=k===1?jd.jidx0:jd.jidx;const provider=PALL[ix]||jd.fam;\n' +
    ' if(!provider||PALL.indexOf(provider)<0)throw new Error(\'FAIL-CLOSED: pkgPPJ judge \'+k+\' route index \'+ix+\' has no provider\');\n' +
    ' out.push({json:{ppj_slot:k,ppj_provider:provider,seat:jd.seat,api_model:PB.judges[k-1].api_model,run_token:PB.run_token,conv_id:"odv1-" + $execution.id,ppj_nonce:nonce,ppj_t0:t0}});}'
  );

  for (const k of [1, 2, 3]) {
    addNodeOp(
      `Panel Judge ${k} openrouter`,
      `pj${k}-dynamic-provider`,
      `const K=${k},P="openrouter";const it=$('Panel Judges Collect').all();`,
      `const K=${k};const _pjPrep=$('Panel Judges Prep').all().find(i=>i&&i.json&&i.json.ppj_slot===K);const P=(_pjPrep&&_pjPrep.json&&_pjPrep.json.ppj_provider)||'openrouter';const it=$('Panel Judges Collect').all();`
    );
  }

  // Fix qrAdd in Panel Check, QR Merge, QR Follow Build -> append AFTER DEBATE TRANSCRIPT, supporting Gemini contents & Anthropic arrays!
  const NEW_QR_ADD_FN =
    "function qrAdd(body,TXT){if(!TXT)return body;const ANCHOR='DEBATE TRANSCRIPT\\n\\n';const ins=u=>{const s=String(u);if(!s.includes(ANCHOR))throw new Error('a judge body holds no transcript anchor');return s.replace(/\\s+$/,'')+'\\n\\n'+TXT;};const b=JSON.parse(JSON.stringify(body));if(Array.isArray(b.contents)){for(let i=b.contents.length-1;i>=0;i--){const x=b.contents[i];if(!x||x.role!=='user'||!Array.isArray(x.parts))continue;const p=x.parts.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;}}throw new Error('a gemini judge body holds no transcript anchor');}const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages or contents');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'&&x.content.includes(ANCHOR)){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;}}}throw new Error('a judge body holds no user transcript message');}";

  const NEW_QR_ADD_IIFE = `(${NEW_QR_ADD_FN.replace('function qrAdd', 'function')})`;

  const OLD_QR_ADD_PANEL_CHECK =
    "(function(body,TXT){const QR_AT='DEBATE TRANSCRIPT\\n\\n=== ';const ins=u=>{const k=String(u).indexOf(QR_AT);if(k<0)throw new Error('a judge body holds no transcript anchor');return u.slice(0,k)+TXT+'\\n\\n'+u.slice(k);};\n" +
    " const b=JSON.parse(JSON.stringify(body));const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(p=>p&&typeof p.text==='string'&&p.text.includes(QR_AT));if(!p)throw new Error('a judge body holds no transcript anchor');p.text=ins(p.text);return b;}}throw new Error('a judge body has no user message');})";

  addNodeOp('Panel Check', 'panel-check-qradd-suffix', OLD_QR_ADD_PANEL_CHECK, NEW_QR_ADD_IIFE);
  addNodeOp('Reserve Build', 'reserve-build-qradd-suffix', OLD_QR_ADD_PANEL_CHECK, NEW_QR_ADD_IIFE);

  // Grader Defect #2: update all 7 LIB + 2 MAP + Reserve Build + QR Follow Final + Alternate Pass Call copies of qrAdd()
  for (const idx of [620, 1523, 1934, 2297, 3266, 3332, 3493]) {
    addLibOp(idx, `lib-${idx}-qradd-suffix-gemini`, OLD_QR_ADD_PANEL_CHECK, NEW_QR_ADD_IIFE);
  }
  addMapEditOp('Send Back Build', 119, 'map-sb-119-qradd-suffix-gemini', OLD_QR_ADD_PANEL_CHECK, NEW_QR_ADD_IIFE);
  addMapEditOp('Late Gate Build', 284, 'map-lgb-284-qradd-suffix-gemini', OLD_QR_ADD_PANEL_CHECK, NEW_QR_ADD_IIFE);
  addLibOp(
    3493,
    'lib-3493-gemini-rounds-read',
    "((J&&J.body.messages)||[]).forEach(m=>{if(m&&m.role!=='assistant')add(m.content);});",
    "((J&&(J.body.messages||J.body.contents))||[]).forEach(m=>{if(m&&m.role!=='assistant'&&m.role!=='model')add(m.content!==undefined?m.content:m.parts);});"
  );

  // Grader Defect #1: include 'Panel Reserve direct' in RESERVE_NODES, MAP __L/XN (+ Grok match), & stub headers
  addLibOp(
    2298,
    'lib-2298-reserve-nodes-direct',
    "const RESERVE_NODES=['Panel Reserve openrouter'];",
    "const RESERVE_NODES=['Panel Reserve openrouter','Panel Reserve direct'];"
  );
  for (const [key, pIdx, shortId] of [
    ['Panel Payloads', 1, 'pp'],
    ['Alternate Payloads', 1, 'ap'],
    ['R2 Alternate Payloads', 1, 'r2ap'],
    ['Send Back Build', 31, 'sb'],
    ['Alt Send Back Build', 31, 'asb'],
    ['R2 Alt Send Back Build', 31, 'r2asb']
  ]) {
    addMapEditOp(
      key,
      pIdx,
      `map-${shortId}-reserve-direct-L`,
      "\"Panel Reserve openrouter\":()=>$('Panel Reserve openrouter')",
      "\"Panel Reserve openrouter\":()=>$('Panel Reserve openrouter'),\"Panel Reserve direct\":()=>$('Panel Reserve direct')"
    );
  }
  for (const [key, pIdx, xnFind, shortId] of [
    ['Send Back Build', 163, "if(/^x-ai\\//.test(String(j.api_model||j.body.model||''))){const XN=['Panel Judge 1 openrouter','Panel Judge 2 openrouter','Panel Judge 3 openrouter','Panel Reserve openrouter'", 'sb'],
    ['Alt Send Back Build', 147, "if(/^x-ai\\//.test(String(j.api_model||j.body.model||''))){const XN=['Alternate Call openrouter','Early Alternate Reply','Alternate Cure Call openrouter','Panel Judge 1 openrouter','Panel Judge 2 openrouter','Panel Judge 3 openrouter','Panel Reserve openrouter'", 'asb'],
    ['R2 Alt Send Back Build', 147, "if(/^x-ai\\//.test(String(j.api_model||j.body.model||''))){const XN=['R2 Alternate Call openrouter','R2 Alternate Cure Call openrouter','Panel Judge 1 openrouter','Panel Judge 2 openrouter','Panel Judge 3 openrouter','Panel Reserve openrouter'", 'r2asb']
  ]) {
    addMapEditOp(
      key,
      pIdx,
      `map-${shortId}-reserve-direct-XN`,
      xnFind,
      xnFind.replace("if(/^x-ai\\//", "if(/^(?:x-ai\\/|grok-)/i") + ",'Panel Reserve direct'"
    );
    addMapEditOp(
      key,
      pIdx,
      `map-${shortId}-grok-match`,
      "if(/^x-ai\\//.test(String(xj.model||''))&&typeof xc==='string'",
      "if(/^(?:x-ai\\/|grok-)/i.test(String(xj.model||''))&&typeof xc==='string'"
    );
  }
  for (const stNode of ['Panel Payloads', 'Alternate Payloads', 'Send Back Build', 'Alt Send Back Build']) {
    addNodeOp(
      stNode,
      `${stNode}-stub-reserve-direct`,
      '$("Panel Reserve openrouter");',
      '$("Panel Reserve openrouter");$("Panel Reserve direct");'
    );
  }

  const OLD_QR_ADD_CODE =
    "const QR_AT='DEBATE TRANSCRIPT\\n\\n=== ';\n" +
    "function qrAdd(body,TXT){const ins=u=>{const k=String(u).indexOf(QR_AT);if(k<0)throw new Error('a judge body holds no transcript anchor');return u.slice(0,k)+TXT+'\\n\\n'+u.slice(k);};\n" +
    " const b=JSON.parse(JSON.stringify(body));const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(p=>p&&typeof p.text==='string'&&p.text.includes(QR_AT));if(!p)throw new Error('a judge body holds no transcript anchor');p.text=ins(p.text);return b;}}throw new Error('a judge body has no user message');}";

  addNodeOp('QR Merge', 'qr-merge-qradd-suffix', OLD_QR_ADD_CODE, NEW_QR_ADD_FN);
  addNodeOp('QR Follow Build', 'qr-follow-build-qradd-suffix', OLD_QR_ADD_CODE, NEW_QR_ADD_FN);
  addNodeOp('QR Follow Final', 'qr-follow-final-qradd-suffix', OLD_QR_ADD_CODE, NEW_QR_ADD_FN);

  // QR Ask Build, QR Check, QR Follow Build, QR Final, QR Answer D/C Build, QR Follow Final, QR Follow D/C Build: allow all 7 families + support Gemini contents/messages
  addNodeOp(
    'QR Ask Build',
    'qr-ask-allow-all-fams',
    "return PB.judges.map((j,i)=>{if(j.fam!=='openrouter')throw new Error('seat '+j.seat+' is '+j.fam+'; the question round routes only OpenRouter judge seats');\n return {json:{i,seat:j.seat,body:addUser(j.body,ASK)}};});",
    "return PB.judges.map((j,i)=>{const __b=Array.isArray(j.body&&j.body.contents)?Object.assign({},j.body,{contents:j.body.contents.concat([{role:'model',parts:[{text:'I will not judge yet. I will first put one question to each debater.'}]},{role:'user',parts:[{text:ASK+'\\n\\nQUESTION ROUND: reply ONLY with the JSON of two questions.'}]}])}):addUser(j.body,ASK);\n return {json:{i,seat:j.seat,fam:j.fam||'openrouter',api_model:j.api_model,run_token:PB.run_token,body:__b}};});"
  );
  addNodeOp(
    'QR Follow Build',
    'qr-follow-allow-all-fams',
    "return PB.judges.map((j,i)=>{if(j.fam!=='openrouter')throw new Error('seat '+j.seat+' is '+j.fam+'; the follow-up pass routes only OpenRouter judge seats');\n" +
    " const b=qrAdd(j.body,TXT);b.messages.push({role:'assistant',content:'I will not judge yet. I will first decide whether any answer needs a follow-up.'});b.messages.push({role:'user',content:ASK(j.seat)});b.messages.push({role:'system',content:'FOLLOW-UP: this reply is only the JSON of at most two follow-ups. Do not write a judgment, a verdict or any verdict field in this reply; the judgment comes in a later turn.'});delete b.response_format;\n" +
    " return {json:{i,seat:j.seat,body:b}};});",
    "return PB.judges.map((j,i)=>{const __qb=qrAdd(j.body,TXT);let b=__qb;if(Array.isArray(b&&b.contents)){b=Object.assign({},b,{contents:b.contents.concat([{role:'model',parts:[{text:'I will not judge yet. I will decide whether any answer needs a follow-up.'}]},{role:'user',parts:[{text:ASK(j.seat)+'\\n\\nFOLLOW-UP: reply ONLY with JSON.'}]}])});}else{b.messages.push({role:'assistant',content:'I will not judge yet. I will first decide whether any answer needs a follow-up.'});b.messages.push({role:'user',content:ASK(j.seat)});b.messages.push({role:'system',content:'FOLLOW-UP: this reply is only the JSON of at most two follow-ups. Do not write a judgment, a verdict or any verdict field in this reply; the judgment comes in a later turn.'});}delete b.response_format;\n" +
    " return {json:{i,seat:j.seat,fam:j.fam||'openrouter',api_model:j.api_model,run_token:PB.run_token,body:b}};});"
  );
  addNodeOp(
    'QR Check',
    'qr-check-carry-fam',
    "return {json:{...out,retry:bad.length>0||rs.length>0,why:bad,redirect:rd,body}};",
    "return {json:{...out,fam:a.fam||'openrouter',api_model:a.api_model,run_token:a.run_token,retry:bad.length>0||rs.length>0,why:bad,redirect:rd,body}};"
  );

  // Check & patch QR Answer D Build / QR Answer C Build / QR Follow D Build / QR Follow C Build to pass fam and allow all 7 families!
  for (const [bName, prevNode, side] of [
    ['QR Answer D Build', 'QR Final', 'defender'],
    ['QR Answer C Build', 'QR Final', 'challenger'],
    ['QR Follow D Build', 'QR Follow Final', 'defender'],
    ['QR Follow C Build', 'QR Follow Final', 'challenger']
  ]) {
    addNodeOp(
      bName,
      `${bName}-allow-direct`,
      `if(r!=='anthropic'&&r!=='openrouter')return [{json:{route:'skip',side:'${side}',why:D[0].q.route_why||'no route'}}];`,
      `if(!r||r==='skip')return [{json:{route:'skip',side:'${side}',why:(D[0].q.route_why||'no route')}}];`
    );
    if (side === 'challenger') {
      const isFollow = bName.includes('Follow');
      const dOrNode = isFollow ? 'QR Follow D openrouter' : 'QR Answer';
      const dAntNode = isFollow ? 'QR Follow D anthropic' : 'QR Answer D anthropic';
      const dDirNode = isFollow ? 'QR Follow D direct' : 'QR Answer D direct';
      addNodeOp(
        bName,
        `${bName}-batch-direct`,
        `if(__DB.length&&__DB[0].batch===true&&(__DB[0].route==='openrouter'||__DB[0].route==='anthropic')){let __R=null;try{const __hn=__DB[0].route==='openrouter'?$('${dOrNode}'):$('${dAntNode}');`,
        `if(__DB.length&&__DB[0].batch===true&&(__DB[0].route==='openrouter'||__DB[0].route==='anthropic'||['openai','gemini','grok','mimo','deepseek'].includes(__DB[0].route))){let __R=null;try{const __hn=__DB[0].route==='openrouter'?$('${dOrNode}'):__DB[0].route==='anthropic'?$('${dAntNode}'):$('${dDirNode}');`
      );
    }
  }
  for (const qfNode of ['QR Final', 'QR Follow Final']) {
    const qfCode = nodeByName[qfNode].parameters.jsCode;
    const oldRouteLine = qfCode.match(/const RS=\$\('Resolve Seats'\)\.first\(\)\.json;[^\n]+/);
    if (!oldRouteLine) throw new Error('Could not find RS route line in ' + qfNode);
    const oldLine = oldRouteLine[0];
    if (!oldLine.includes("route:'gemini'")) {
      addNodeOp(
        qfNode,
        `${qfNode}-route-all-fams`,
        "x.fam==='anthropic'?{route:'anthropic',model:x.direct_model||aid(x.model)}:x.fam==='openrouter'?{route:'openrouter',model:x.model}:{route:'skip',why:'the '+side+' seat is of family '+x.fam+', which the question round does not route'}",
        "x.fam==='anthropic'?{route:'anthropic',model:x.direct_model||aid(x.model)}:x.fam==='openrouter'?{route:'openrouter',model:x.model}:(['openai','gemini','grok','mimo','deepseek'].includes(x.fam)?{route:x.fam,model:x.model}:{route:'skip',why:'the '+side+' seat is of family '+x.fam+', which the question round does not route'})"
      );
      addNodeOp(
        qfNode,
        `${qfNode}-body-all-fams`,
        "const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:U}]}:rt.route==='openrouter'?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:U}]}:null;",
        "const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:U}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:U}]}:null;"
      );
    }
  }

  // Build Save Body: __R / __J / __CU direct-node + multi-provider accounting
  const BSB_OLD_DECL =
    'const __L={"D1 Extract":()=>$(\'D1 Extract\'),"C1 Extract":()=>$(\'C1 Extract\'),"D2 Extract":()=>$(\'D2 Extract\'),"C2 Extract":()=>$(\'C2 Extract\'),"D3 Extract":()=>$(\'D3 Extract\'),"C3 Extract":()=>$(\'C3 Extract\'),"D4 Extract":()=>$(\'D4 Extract\'),"C4 Extract":()=>$(\'C4 Extract\'),"Synthesis Normalizer":()=>$(\'Synthesis Normalizer\'),"Verdict Normalizer":()=>$(\'Verdict Normalizer\'),"Diagnostic Normalizer":()=>$(\'Diagnostic Normalizer\'),"Cure Call openrouter":()=>$(\'Cure Call openrouter\')};';
  const BSB_NEW_DECL =
    'const __L={"D1 Extract":()=>$(\'D1 Extract\'),"C1 Extract":()=>$(\'C1 Extract\'),"D2 Extract":()=>$(\'D2 Extract\'),"C2 Extract":()=>$(\'C2 Extract\'),"D3 Extract":()=>$(\'D3 Extract\'),"C3 Extract":()=>$(\'C3 Extract\'),"D4 Extract":()=>$(\'D4 Extract\'),"C4 Extract":()=>$(\'C4 Extract\'),"Synthesis Normalizer":()=>$(\'Synthesis Normalizer\'),"Verdict Normalizer":()=>$(\'Verdict Normalizer\'),"Diagnostic Normalizer":()=>$(\'Diagnostic Normalizer\'),"Cure Call openrouter":()=>$(\'Cure Call openrouter\'),"Lazy Accept SJ Call":()=>$(\'Lazy Accept SJ Call\'),"Lazy Accept SJ Return Call":()=>$(\'Lazy Accept SJ Return Call\')};';
  addNodeOp('Build Save Body', 'bsb-decl-L', BSB_OLD_DECL, BSB_NEW_DECL);

  addNodeOp(
    'Build Save Body',
    'bsb-usage-all-fams',
    "const __U=(n)=>{try{return __L[n]().first().json.usage||{};}catch(e){return {};}};const __R=['D1','C1','D2','C2','D3','C3','D4','C4'].map(r=>__U(r+' Extract'));  const __J=['Synthesis Normalizer','Verdict Normalizer','Diagnostic Normalizer'].map(n=>{const x=__U(n);return {input_tokens:Number(x.prompt_tokens)||0,output_tokens:Number(x.completion_tokens)||0,cache_creation_input_tokens:Number(x.prompt_tokens_details&&x.prompt_tokens_details.cache_write_tokens)||0,cache_read_input_tokens:Number((x.prompt_tokens_details&&x.prompt_tokens_details.cached_tokens)||x.prompt_cache_hit_tokens)||0};});\n" +
    "const __CU=['deepseek','openai','gemini','grok','mimo','openrouter'].map(f=>{let j=null;try{if(!__L['Cure Call '+f]().isExecuted)return null;j=__L['Cure Call '+f]().first().json;}catch(e){return null;}if(!j)return null;if(j.usageMetadata){const m=j.usageMetadata;return {input_tokens:Number(m.promptTokenCount)||0,output_tokens:(Number(m.candidatesTokenCount)||0)+(Number(m.thoughtsTokenCount)||0),cache_creation_input_tokens:0,cache_read_input_tokens:Number(m.cachedContentTokenCount)||0};}const u=j.usage||{};return {input_tokens:Number(u.prompt_tokens)||0,output_tokens:Number(u.completion_tokens)||0,cache_creation_input_tokens:Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0,cache_read_input_tokens:Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0};}).filter(Boolean);",
    "const __normU=(j)=>{if(!j||typeof j!=='object')return {input_tokens:0,output_tokens:0,cache_creation_input_tokens:0,cache_read_input_tokens:0};if(j.usageMetadata){const m=j.usageMetadata;return {input_tokens:Number(m.promptTokenCount)||0,output_tokens:(Number(m.candidatesTokenCount)||0)+(Number(m.thoughtsTokenCount)||0),cache_creation_input_tokens:0,cache_read_input_tokens:Number(m.cachedContentTokenCount)||0};}const u=j.usage||{};if(u.input_tokens!==undefined&&u.prompt_tokens===undefined&&u.prompt_cache_hit_tokens===undefined){const xw=Number(u.cache_creation_input_tokens)||0,xr=Number(u.cache_read_input_tokens)||0;return {input_tokens:(Number(u.input_tokens)||0)+xw+xr,output_tokens:Number(u.output_tokens)||0,cache_creation_input_tokens:xw,cache_read_input_tokens:xr};}if(u.prompt_cache_hit_tokens!==undefined){const cr=Number(u.prompt_cache_hit_tokens)||0,mi=Number(u.prompt_cache_miss_tokens)||0;return {input_tokens:mi+cr,output_tokens:Number(u.completion_tokens)||0,cache_creation_input_tokens:0,cache_read_input_tokens:cr};}return {input_tokens:Number(u.prompt_tokens)||0,output_tokens:Number(u.completion_tokens)||0,cache_creation_input_tokens:Number(u.prompt_tokens_details&&u.prompt_tokens_details.cache_write_tokens)||0,cache_read_input_tokens:Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||0)||0};};\n" +
    "const __U=(n)=>{try{return __L[n]().first().json.usage||{};}catch(e){return {};}};const __R=['D1','C1','D2','C2','D3','C3','D4','C4'].map(r=>__U(r+' Extract'));  const __J=['Synthesis Normalizer','Verdict Normalizer','Diagnostic Normalizer','Lazy Accept SJ Call','Lazy Accept SJ Return Call'].map(n=>{try{if(!__L[n]().isExecuted)return null;return __normU(__L[n]().first().json);}catch(e){return null;}}).filter(Boolean);\n" +
    "const __CU=['Cure Call openrouter'].map(f=>{let j=null;try{if(!__L[f]().isExecuted)return null;j=__L[f]().first().json;}catch(e){return null;}return __normU(j);}).filter(Boolean);"
  );

  // Panel Tokens & Salvage Tokens stubs: register all new static $() declarations cleanly so no new computed $() or manual pointer errors occur!
  const OLD_PT_DECL = '$("Close Group Retry Call openrouter");$(String());';
  const NEW_PT_DECL = ALL_NEW_MAIN_CALL_NODES.map(n => `$("${n}");`).join('') + OLD_PT_DECL;
  addNodeOp('Panel Tokens', 'panel-tokens-stub-decls', OLD_PT_DECL, NEW_PT_DECL);
  addNodeOp('Salvage Tokens', 'salvage-tokens-stub-decls', OLD_PT_DECL, NEW_PT_DECL);

  return { ops };
}

// Phase 2 structural transform (Switch expansions, Direct ExecuteWorkflow nodes, Batch Primer pipelines, Lazy Accept pipelines, OR WRAPPER_V1)
function applyStructuralRev13(wf, liveOrig) {
  const nodeMap = () => new Map(wf.nodes.map(n => [n.name, n]));

  function replaceNode(name, next) {
    const idx = wf.nodes.findIndex(n => n.name === name);
    if (idx < 0) throw new Error('Structural transform missing node: ' + name);
    wf.nodes[idx] = next;
  }

  function addNode(node) {
    if (wf.nodes.some(n => n.name === node.name)) throw new Error('Duplicate node name: ' + node.name);
    wf.nodes.push(node);
  }

  // -------------------------------------------------------------------------
  // 1. 17 Debater Switches -> Add `<Stage> Call direct` (executeWorkflow -> __DIRECT_LLM_WF_ID__)
  //    Outputs 1, 2, 3, 4, 6 -> `<Stage> Call direct`; Output 0 -> `<Stage> Call anthropic`; Output 5 -> `<Stage> Call openrouter`
  // -------------------------------------------------------------------------
  const DEBATER_STAGES = [
    'D1','C1','D2','C2','D3','C3','D4','C4',
    'C1B','D2B','C2B','D3B','C3B','D4B','C4B','C3G','C4G'
  ];

  for (const st of DEBATER_STAGES) {
    const routeName = `${st} Route`;
    const routeNode = nodeMap().get(routeName);
    const orNode = nodeMap().get(`${st} Call openrouter`);
    const antNode = nodeMap().get(`${st} Call anthropic`);
    if (!routeNode || !orNode || !antNode) throw new Error('Missing debater nodes for ' + st);

    const directName = `${st} Call direct`;
    const isB = /[BG]$/.test(st);
    const sideLabel = st[0] === 'D' ? 'defender' : 'challenger';
    const pos = [orNode.position[0], Math.round((antNode.position[1] + orNode.position[1]) / 2)];
    const onErr = orNode.onError || 'continueErrorOutput';

    const directNode = makeDirectExecNode(directName, pos, {
      famExpr: '={{ $json.call.fam }}',
      modelExpr: '={{ $json.call.model }}',
      bodyExpr: '={{ $json.call.body }}',
      cacheKeyExpr: `={{ $json.run_token + ':${sideLabel}' }}`,
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: st.toLowerCase(),
      onError: onErr
    });
    addNode(directNode);

    const mainConns = wf.connections[routeName].main;
    for (const bi of [1, 2, 3, 4, 6]) {
      mainConns[bi] = [{ node: directName, type: 'main', index: 0 }];
    }
    wf.connections[directName] = JSON.parse(JSON.stringify(wf.connections[orNode.name]));

    // Upgrade OpenRouter HTTP node WRAPPER_V1
    orNode.parameters.jsonBody = makeUnifiedOpenRouterWrapperExpr('$json.call.body');

    // Update retry/gen body expressions if present (make sure B/G Extract works when Call direct ran!)
    if (isB) {
      // Nothing extra needed because <Stage> Call direct connects directly to <Stage> Extract + Failure Salvage!
    }
  }

  // Also check D1..C4 / C1B..C4B / C3G / C4G Anthropic HTTP nodes: clean body expression? Already '={{ $json.call.body }}'.

  // -------------------------------------------------------------------------
  // 2. 7 Judge / Reserve / Single Switches -> Expand to 7 outputs (deepseek=0, openai=1, gemini=2, grok=3, mimo=4, openrouter=5, anthropic=6)
  // -------------------------------------------------------------------------
  for (const k of [1, 2, 3]) {
    const rName = `Panel Judge ${k} Route`;
    const rNode = nodeMap().get(rName);
    const targetName = `Panel Judge ${k} openrouter`;
    rNode.parameters.numberOutputs = 7;
    rNode.parameters.output = `={{ $('Panel Build').first().json.judges[${k - 1}].jidx }}`;
    rNode.parameters.fallbackOutput = 'extra';
    const nextArr = Array.from({ length: 7 }, () => [{ node: targetName, type: 'main', index: 0 }]);
    nextArr.push([{ node: 'Provider Removed Stop', type: 'main', index: 0 }]);
    wf.connections[rName] = { main: nextArr };
  }

  const NON_PANEL_SWITCHES = [
    {
      route: 'Reserve Route',
      orName: 'Panel Reserve openrouter',
      directName: 'Panel Reserve direct',
      outputExpr: "={{ $('Reserve Build').first().json.jidx0 }}",
      buildNode: 'Reserve Build',
      bodyField: 'body',
      cacheKeyExpr: "={{ $('Reserve Build').first().json.run_token + ':judge:' + $('Reserve Build').first().json.seat }}",
      stage: 'panel_reserve'
    },
    {
      route: 'Synthesis Judge Route',
      orName: 'Synthesis Call openrouter',
      directName: 'Synthesis Call direct',
      outputExpr: "={{ $('Build Synthesis').first().json.jidx }}",
      buildNode: 'Build Synthesis',
      bodyField: 'requestBody',
      cacheKeyExpr: "={{ $('Init Seats').first().json.run_token + ':synthesis:deepseek_debate' }}",
      stage: 'synthesis'
    },
    {
      route: 'Diagnostic Judge Route',
      orName: 'Diagnostic Call openrouter',
      directName: 'Diagnostic Call direct',
      outputExpr: "={{ $('Build Diagnostic Prompt').first().json.jidx }}",
      buildNode: 'Build Diagnostic Prompt',
      bodyField: 'requestBody',
      cacheKeyExpr: "={{ $('Init Seats').first().json.run_token + ':diag:' + $('Init Seats').first().json.single_judge }}",
      stage: 'diagnostic'
    },
    {
      route: 'Verdict Judge Route',
      orName: 'Verdict Call openrouter',
      directName: 'Verdict Call direct',
      outputExpr: "={{ $('Build Independent Verdict').first().json.jidx }}",
      buildNode: 'Build Independent Verdict',
      bodyField: 'verdictBody',
      cacheKeyExpr: "={{ $('Init Seats').first().json.run_token + ':single:' + $('Init Seats').first().json.single_judge }}",
      stage: 'single_verdict'
    }
  ];

  for (const cfg of NON_PANEL_SWITCHES) {
    const rNode = nodeMap().get(cfg.route);
    const orNode = nodeMap().get(cfg.orName);
    if (!rNode || !orNode) throw new Error('Missing non-panel switch/call: ' + cfg.route);

    rNode.parameters.numberOutputs = 7;
    rNode.parameters.output = cfg.outputExpr;
    rNode.parameters.fallbackOutput = 'extra';

    const directNode = makeDirectExecNode(cfg.directName, [orNode.position[0], orNode.position[1] - 180], {
      famExpr: `={{ $('${cfg.buildNode}').first().json.fam || ${FAM_EXPR_FN}('', $('${cfg.buildNode}').first().json.judge_model || ($('${cfg.buildNode}').first().json.${cfg.bodyField} && $('${cfg.buildNode}').first().json.${cfg.bodyField}.model)) }}`,
      modelExpr: `={{ ($('${cfg.buildNode}').first().json.${cfg.bodyField} && $('${cfg.buildNode}').first().json.${cfg.bodyField}.model) || $('${cfg.buildNode}').first().json.api_model || $('${cfg.buildNode}').first().json.judge_model || '' }}`,
      bodyExpr: `={{ $('${cfg.buildNode}').first().json.${cfg.bodyField} }}`,
      cacheKeyExpr: cfg.cacheKeyExpr,
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: cfg.stage,
      onError: orNode.onError || 'continueRegularOutput'
    });
    addNode(directNode);

    const routeConns = [];
    for (let i = 0; i < 7; i++) {
      routeConns.push([{ node: i === 5 ? cfg.orName : cfg.directName, type: 'main', index: 0 }]);
    }
    routeConns.push([{ node: 'Provider Removed Stop', type: 'main', index: 0 }]);
    wf.connections[cfg.route] = { main: routeConns };
    wf.connections[cfg.directName] = JSON.parse(JSON.stringify(wf.connections[cfg.orName]));

    orNode.parameters.jsonBody = makeUnifiedOpenRouterWrapperExpr(`$('${cfg.buildNode}').first().json.${cfg.bodyField}`);
  }

  // -------------------------------------------------------------------------
  // 3. 4 QR Answer / Follow Switches -> Add `<QR> direct` for openai/gemini/grok/mimo/deepseek
  // -------------------------------------------------------------------------
  const QR_ROUTES = [
    { route: 'QR Answer D Route', orName: 'QR Answer', doneName: 'QR Answer D Done', directName: 'QR Answer D direct', stage: 'qr_answer_d' },
    { route: 'QR Answer C Route', orName: 'QR Answer C openrouter', doneName: 'QR Answer C Done', directName: 'QR Answer C direct', stage: 'qr_answer_c' },
    { route: 'QR Follow D Route', orName: 'QR Follow D openrouter', doneName: 'QR Follow D Done', directName: 'QR Follow D direct', stage: 'qr_follow_d' },
    { route: 'QR Follow C Route', orName: 'QR Follow C openrouter', doneName: 'QR Follow C Done', directName: 'QR Follow C direct', stage: 'qr_follow_c' }
  ];

  for (const q of QR_ROUTES) {
    const rNode = nodeMap().get(q.route);
    const orNode = nodeMap().get(q.orName);
    const doneNode = nodeMap().get(q.doneName);
    const antNode = wf.nodes.find(n => n.name === q.route.replace(' Route', ' anthropic'));
    if (!rNode || !orNode || !doneNode || !antNode) throw new Error('Missing QR route nodes for ' + q.route);

    rNode.parameters.numberOutputs = 4;
    rNode.parameters.output =
      "={{ $json.route==='anthropic'?0:($json.route==='openrouter'?1:(['openai','gemini','grok','mimo','deepseek'].includes($json.route)?2:3)) }}";

    const dNode = makeDirectExecNode(q.directName, [orNode.position[0], orNode.position[1] + 150], {
      famExpr: "={{ $json.route || 'openrouter' }}",
      modelExpr: "={{ $json.model || ($json.body && $json.body.model) || '' }}",
      bodyExpr: "={{ $json.body }}",
      cacheKeyExpr: `={{ ($('Init Seats').first().json.run_token || 'odv1') + ':${q.stage}' }}`,
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: q.stage,
      onError: orNode.onError || 'continueRegularOutput'
    });
    addNode(dNode);

    wf.connections[q.route] = {
      main: [
        [{ node: antNode.name, type: 'main', index: 0 }],
        [{ node: orNode.name, type: 'main', index: 0 }],
        [{ node: dNode.name, type: 'main', index: 0 }],
        [{ node: doneNode.name, type: 'main', index: 0 }]
      ]
    };
    wf.connections[dNode.name] = JSON.parse(JSON.stringify(wf.connections[orNode.name]));
    orNode.parameters.jsonBody = makeUnifiedOpenRouterWrapperExpr('$json.body');
  }

  // -------------------------------------------------------------------------
  // 4. Panel Judges Parallel HTTP jsonBody: fix qrAdd suffix + unified WRAPPER_V1
  // -------------------------------------------------------------------------
  {
    const pjp = nodeMap().get('Panel Judges Parallel');
    const unifiedOrStr = makeUnifiedOpenRouterWrapperExpr('0').slice(4, -3).replace(/\(0\)$/, '');
    pjp.parameters.jsonBody =
      "={{ (()=>{const ORW=" + unifiedOrStr + ";\n" +
      "const __qrm=()=>{const PB=$('Panel Build').first().json;const k=$json.ppj_slot;try{const __q=$('QR Merge');if(__q&&__q.isExecuted){const __m=__q.first().json;if(__m&&__m.qr_ok===true&&Array.isArray(__m.judges)&&__m.judges[k-1]){const __j=__m.judges[k-1];if(__j.body)return __j.body;return (function(body,TXT){const ANCHOR='DEBATE TRANSCRIPT\\n\\n';const ins=u=>{const s=String(u);if(!s.includes(ANCHOR))throw new Error('a judge body holds no transcript anchor');return s.replace(/\\s+$/,'')+'\\n\\n'+TXT;};const b=JSON.parse(JSON.stringify(body));if(Array.isArray(b.contents)){for(let i=b.contents.length-1;i>=0;i--){const x=b.contents[i];if(!x||x.role!=='user'||!Array.isArray(x.parts))continue;const p=x.parts.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;} }throw new Error('a gemini judge body holds no transcript anchor');}const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'&&x.content.includes(ANCHOR)){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;} } }throw new Error('a judge body has no user message');})(PB.judges[k-1].body,__m.qa_text);} } }catch(e){}return PB.judges[k-1].body;};\n" +
      "let body=__qrm();if($json.ppj_provider==='openrouter')body=ORW(body);const o=Object.assign({},$json);o.body=body;o.cache_key=($json.run_token||$('Init Seats').first().json.run_token)+':judge:'+($json.seat||$json.ppj_slot);return o;})() }}";
  }

  // -------------------------------------------------------------------------
  // 5. Dynamic Cure Routes on ALL Main Cure / FUM ExecuteWorkflow nodes
  // -------------------------------------------------------------------------
  for (const nm of ['Panel Cure Call 1 openrouter', 'Panel Cure Call 2 openrouter', 'Panel Cure Call 3 openrouter', 'Alternate Cure Call openrouter', 'Cure Call openrouter']) {
    const n = nodeMap().get(nm);
    if (!n) throw new Error('Missing Cure node: ' + nm);
    n.parameters.workflowInputs.value.route =
      `={{ ${CURE_ROUTE_EXPR_FN}($json.cure && $json.cure.skip, $json.cure && $json.cure.fam, $json.cure && ($json.cure.model || $json.cure.api_model || ($json.cure.body && $json.cure.body.model))) }}`;
  }
  for (const nm of ['FUM Call Panel 1 openrouter', 'FUM Call Panel 2 openrouter', 'FUM Call Panel 3 openrouter', 'FUM Call Alternate openrouter', 'FUM Call Cure openrouter']) {
    const n = nodeMap().get(nm);
    if (!n) throw new Error('Missing FUM node: ' + nm);
    n.parameters.workflowInputs.value.route =
      `={{ ${CURE_ROUTE_EXPR_FN}(false, $json.fum && $json.fum.fam, $json.fum && ($json.fum.model || ($json.fum.body && $json.fum.body.model))) }}`;
  }

  // -------------------------------------------------------------------------
  // 5b. Panel Cure Needed?: gate LLM cure dispatch when 0 enforced LIVE K- defects & cure_trial_resend !== true
  // -------------------------------------------------------------------------
  {
    const pcn = nodeMap().get('Panel Cure Needed?');
    if (!pcn) throw new Error('Missing node: Panel Cure Needed?');
    const TRIAL_RULES = ['K-LB','K-G9','K-G10','K-G11','K-S2','K-LXX','K-P','K-FC','K-FF','K-UNX','K-R','K-L2','C4-RENUM','C4-PRESS','K-CMTL','K-RUL','K-KJV','K-AG','K-ML','K-SU','K-RUD','K-GLS'];
    pcn.parameters.conditions.conditions[0].leftValue =
      `={{ ($('Init Seats').first().json.cure_trial_resend === true) ? ($json.summary||[]).some(s=>(s.drv||[]).length>0) : ($json.summary||[]).some(s=>(s.drv||[]).some(x=>x&&!${JSON.stringify(TRIAL_RULES)}.includes(x.rule))) }}`;
  }

  // -------------------------------------------------------------------------
  // 6. Convert single-item / low-fanout HTTP nodes IN-PLACE to ExecuteWorkflow -> ODV1 Direct LLM Call
  // -------------------------------------------------------------------------
  const REC516_EXPR =
    "={{ (b=>{const RX=/\\[THE ROUNDS IN FULL: (\\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\\]\\n\\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL could not be put in the call (held '+(typeof r==='string'?r.length:'none')+' characters; the placeholder says '+m[1]+')');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});})($json.body) }}";

  const IN_PLACE_EXECWF = [
    ['Accept Call openrouter', "={{ $json.acc && $json.acc.fam }}", "={{ $json.acc && $json.acc.api_model }}", "={{ $json.acc && $json.acc.body }}", "={{ $execution.id + ':accept:' + ($json.acc && $json.acc.seat) }}", "accept"],
    ['Accept Return Call openrouter', "={{ $json.acc && $json.acc.fam }}", "={{ ($json.acc && $json.acc.api_model) || ($json.acc && $json.acc.body && $json.acc.body.model) || '' }}", "={{ $json.acc && $json.acc.body }}", "={{ $execution.id + ':accept:' + ($json.acc && $json.acc.seat) }}", "accept_return"],
    ['Send Back Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'panel') }}", "send_back"],
    ['Gate Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'panel') }}", "gate"],
    ['Late Gate Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'panel') }}", "late_gate"],
    ['Alt Send Back Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'alt') }}", "alt_send_back"],
    ['Alt Gate Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'alt') }}", "alt_gate"],
    ['Alt Late Gate Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'alt') }}", "alt_late_gate"],
    ['Alternate Call openrouter', `={{ ${FAM_EXPR_FN}($json.alt && $json.alt.fam, $json.alt && ($json.alt.api_model || ($json.alt.body && $json.alt.body.model))) }}`, "={{ ($json.alt && ($json.alt.api_model || ($json.alt.body && $json.alt.body.model))) || '' }}", "={{ $json.alt && $json.alt.body }}", "={{ ($('Init Seats').first().json.run_token || 'odv1') + ':judge:' + (($json.alt && ($json.alt.pool_seat || $json.alt.seat)) || 'alt') }}", "alternate"],
    ['SJ Re-ask Call openrouter', `={{ ${FAM_EXPR_FN}('', ($('SJ Re-ask Build').first().json.verdictBody && $('SJ Re-ask Build').first().json.verdictBody.model) || $('SJ Re-ask Build').first().json.judge_model) }}`, "={{ ($('SJ Re-ask Build').first().json.verdictBody && $('SJ Re-ask Build').first().json.verdictBody.model) || '' }}", "={{ $('SJ Re-ask Build').first().json.verdictBody }}", "={{ $('Init Seats').first().json.run_token + ':single:' + $('Init Seats').first().json.single_judge }}", "sj_reask"],
    ['Judge Contradiction Call openrouter', `={{ ${FAM_EXPR_FN}('', $json.model || ($json.body && $json.body.model)) }}`, "={{ $json.model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "judge_contradiction"],
    ['QR Ask', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'qr') }}", "qr_ask"],
    ['QR Retry Ask', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'qr') }}", "qr_retry_ask"],
    ['QR Follow Ask', `={{ ${FAM_EXPR_FN}($json.fam, $json.api_model || ($json.body && $json.body.model)) }}`, "={{ $json.api_model || ($json.body && $json.body.model) || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':judge:' + ($json.seat || 'qr') }}", "qr_follow_ask"],
    ['Judge Enforcer Retry Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "je_retry"],
    ['Judge Enforcer Resend Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "je_resend"],
    ['Alt Judge Enforcer Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "alt_je"],
    ['Alt Judge Enforcer Retry Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "alt_je_retry"],
    ['Alt Judge Enforcer Resend Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "alt_je_resend"],
    ['Enforcer Retry Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "enf_retry"],
    ['Enforcer Resend Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "enf_resend"],
    ['Close Group Retry Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", "={{ $json.body }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}", "close_retry"],
    ['Reread Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':reread' }}", "reread"],
    ['Alt Reread Call openrouter', `={{ ${FAM_EXPR_FN}($json.fam, $json.model || ($json.body && $json.body.model)) }}`, "={{ ($json.body && $json.body.model) || $json.model || '' }}", REC516_EXPR, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':reread' }}", "alt_reread"]
  ];

  for (const [name, famExpr, modelExpr, bodyExpr, cacheKeyExpr, stageStr] of IN_PLACE_EXECWF) {
    const cur = nodeMap().get(name);
    if (!cur) throw new Error('Missing HTTP node to replace with executeWorkflow: ' + name);
    const execNode = makeDirectExecNode(name, cur.position, {
      famExpr,
      modelExpr,
      bodyExpr,
      cacheKeyExpr,
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: stageStr,
      onError: cur.onError || 'continueRegularOutput'
    });
    execNode.id = cur.id;
    replaceNode(name, execNode);
  }

  // -------------------------------------------------------------------------
  // 7. Enforcer Cache Primer on `Enforcer Group Batch` & `Close Group Batch`
  //    Run Item 0 FIRST (warms OpenAI 24h KV cache on gpt-6-luna with ~95k rounds516 prefix),
  //    then dispatch Items 1..N concurrently via direct OpenAI HTTP (or OpenRouter backup),
  //    then merge back into exact original order inside `<Batch> Call openrouter`!
  // -------------------------------------------------------------------------
  function buildBatchPrimerPipeline({
    kind, // 'enforcer' | 'close'
    neededNode,
    oldCallNodeName,
    nextTargets,
    prefix
  }) {
    const oldCall = nodeMap().get(oldCallNodeName);
    if (!oldCall) throw new Error('Missing batch node: ' + oldCallNodeName);
    const bx = oldCall.position[0], by = oldCall.position[1];

    const REC516_RESOLVE_FN =
      kind === 'enforcer'
        ? "function resolveBody(it){let b=it.body;const RX=/\\[THE ROUNDS IN FULL: (\\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\\]\\n\\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}"
        : "function resolveBody(it){const n=it.bt==='C'?'Close Enforcer Build':'Assume Check Build';const s=it.bt==='C'?'cec_skip':'acx_skip';const a=$(n).all().map(x=>x.json).filter(j=>j&&j[s]!==true);const j=a[it.k];if(!j)return undefined;if(j.body)return j.body;if(j.copy===2&&a[it.k-1]&&a[it.k-1].side===j.side&&a[it.k-1].body)return Object.assign({},a[it.k-1].body);return undefined;}";

    const splitName = `${prefix} Batch Split`;
    const primerName = `${prefix} Batch Primer`;
    const restIfName = `${prefix} Batch Rest?`;
    const restRouteName = `${prefix} Batch Rest Route`;
    const restOpenaiName = `${prefix} Batch Rest Direct openai`;
    const restOrName = `${prefix} Batch Rest Call openrouter`;

    const famResolveFn =
      "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';\n" +
      "const ENF_FAM=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body&&body.model||''))?'openrouter':'openai');\n";

    // Split prepares Item 0 for Primer AND remembers total count
    const splitNode = {
      parameters: {
        jsCode:
          REC516_RESOLVE_FN + '\n' +
          "const items=$input.all().map(x=>x.json);\n" +
          "if(!items.length)return [];\n" +
          "const it0=items[0];const body0=resolveBody(it0);\n" +
          "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';\n" +
          "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');\n" +
          "return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [bx - 220, by],
      id: crypto.randomUUID(),
      name: splitName
    };

    const primerNode = makeDirectExecNode(primerName, [bx - 110, by], {
      famExpr: '={{ $json.fam }}',
      modelExpr: '={{ $json.model }}',
      bodyExpr: '={{ $json.body }}',
      cacheKeyExpr: '={{ $json.cache_key }}',
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: `${kind}_primer`,
      onError: 'continueRegularOutput'
    });

    // After primer completes, Prepare Remaining Items (1..N) or jump directly to final merge!
    const restPrepName = `${prefix} Batch Rest Prep`;
    const restPrepNode = {
      parameters: {
        jsCode:
          REC516_RESOLVE_FN + '\n' +
          "const allIn=$('" + (kind === 'enforcer' ? 'Enforcer Group Batch Build' : 'Close Group Batch Build') + "').all().map(x=>x.json).filter(x=>x&&x.bt_skip!==true);\n" +
          "if(allIn.length<=1)return [{json:{has_rest:false}}];\n" +
          "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';\n" +
          "const out=[];\n" +
          "for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');\n" +
          " let req=b;\n" +
          " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}\n" +
          " out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});\n" +
          "}\nreturn out;"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [bx - 40, by],
      id: crypto.randomUUID(),
      name: restPrepName
    };

    const restIfNode = {
      parameters: {
        conditions: {
          combinator: 'and',
          conditions: [{ id: crypto.randomUUID(), leftValue: '={{ $json.has_rest === true }}', operator: { operation: 'true', singleValue: true, type: 'boolean' }, rightValue: '' }],
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 1 }
        },
        options: {}
      },
      type: 'n8n-nodes-base.if',
      typeVersion: 2,
      position: [bx + 30, by],
      id: crypto.randomUUID(),
      name: restIfName
    };

    const restRouteNode = {
      parameters: {
        mode: 'expression',
        numberOutputs: 2,
        output: '={{ $json.route_idx }}'
      },
      type: 'n8n-nodes-base.switch',
      typeVersion: 3.2,
      position: [bx + 110, by - 80],
      id: crypto.randomUUID(),
      name: restRouteName
    };

    const restOpenaiHttp = {
      parameters: {
        method: 'POST',
        url: 'https://api.openai.com/v1/chat/completions',
        authentication: 'genericCredentialType',
        genericAuthType: 'httpHeaderAuth',
        sendBody: true,
        specifyBody: 'json',
        jsonBody: '={{ $json.req_body }}',
        options: { timeout: 900000 }
      },
      type: 'n8n-nodes-base.httpRequest',
      typeVersion: 4.3,
      position: [bx + 200, by - 140],
      id: crypto.randomUUID(),
      name: restOpenaiName,
      credentials: { httpHeaderAuth: { id: 'dA6k9ZaS4cl8JimR', name: 'OpenAI Key' } },
      onError: 'continueRegularOutput'
    };

    const restOrHttp = {
      parameters: {
        method: 'POST',
        url: 'https://openrouter.ai/api/v1/chat/completions',
        authentication: 'genericCredentialType',
        genericAuthType: 'httpHeaderAuth',
        sendHeaders: true,
        specifyHeaders: 'keypair',
        headerParameters: { parameters: [{ name: 'x-grok-conv-id', value: '={{ "odv1-" + $execution.id }}' }] },
        sendBody: true,
        specifyBody: 'json',
        jsonBody: makeUnifiedOpenRouterWrapperExpr('$json.req_body'),
        options: { timeout: 900000 }
      },
      type: 'n8n-nodes-base.httpRequest',
      typeVersion: 4.3,
      position: [bx + 200, by + 20],
      id: crypto.randomUUID(),
      name: restOrName,
      credentials: { httpHeaderAuth: { id: '3KOXDCYCjkii6i56', name: 'OpenRouter' } },
      onError: 'continueRegularOutput'
    };

    // Merge Code node keeping EXACT oldCallNodeName!
    const mergeNode = {
      parameters: {
        jsCode:
          `const p0 = $('${primerName}').all().map(x => ({ json: x.json }));\n` +
          `let rOa = [], rOr = [];\n` +
          `try { if ($('${restOpenaiName}').isExecuted) rOa = $('${restOpenaiName}').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }\n` +
          `try { if ($('${restOrName}').isExecuted) rOr = $('${restOrName}').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }\n` +
          `return p0.concat(rOa.length ? rOa : rOr);`
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [bx + 320, by],
      id: oldCall.id,
      name: oldCallNodeName
    };

    addNode(splitNode);
    addNode(primerNode);
    addNode(restPrepNode);
    addNode(restIfNode);
    addNode(restRouteNode);
    addNode(restOpenaiHttp);
    addNode(restOrHttp);
    replaceNode(oldCallNodeName, mergeNode);

    // Wire Needed?[0] -> split -> primer -> restPrep -> restIf
    wf.connections[neededNode].main[0] = [{ node: splitName, type: 'main', index: 0 }];
    wf.connections[splitName] = { main: [[{ node: primerName, type: 'main', index: 0 }]] };
    wf.connections[primerName] = { main: [[{ node: restPrepName, type: 'main', index: 0 }]] };
    wf.connections[restPrepName] = { main: [[{ node: restIfName, type: 'main', index: 0 }]] };
    wf.connections[restIfName] = {
      main: [
        [{ node: restRouteName, type: 'main', index: 0 }],
        [{ node: oldCallNodeName, type: 'main', index: 0 }]
      ]
    };
    wf.connections[restRouteName] = {
      main: [
        [{ node: restOpenaiName, type: 'main', index: 0 }],
        [{ node: restOrName, type: 'main', index: 0 }]
      ]
    };
    wf.connections[restOpenaiName] = { main: [[{ node: oldCallNodeName, type: 'main', index: 0 }]] };
    wf.connections[restOrName] = { main: [[{ node: oldCallNodeName, type: 'main', index: 0 }]] };
    wf.connections[oldCallNodeName] = nextTargets;
  }

  buildBatchPrimerPipeline({
    kind: 'enforcer',
    neededNode: 'Enforcer Group Batch Needed?',
    oldCallNodeName: 'Enforcer Group Batch Call openrouter',
    nextTargets: JSON.parse(JSON.stringify(wf.connections['Enforcer Group Batch Call openrouter'])),
    prefix: 'Enforcer'
  });

  buildBatchPrimerPipeline({
    kind: 'close',
    neededNode: 'Close Group Batch Needed?',
    oldCallNodeName: 'Close Group Batch Call openrouter',
    nextTargets: JSON.parse(JSON.stringify(wf.connections['Close Group Batch Call openrouter'])),
    prefix: 'Close'
  });

  // -------------------------------------------------------------------------
  // 8. Lazy Accept Sub-Chains (SJ / Reserve / Early Alt / Alt)
  //    So upfront Accept only runs for the 3 primary panel judges, while any woken
  //    reserve / alternate / single_judge lazily accepts the posture before judging!
  // -------------------------------------------------------------------------
  function addLazyAcceptSubchain({
    prefix,
    pos,
    selectSeatCode,
    downstreamNode,
    onBranchSourceNode,
    onBranchIndex
  }) {
    const checkName = `${prefix} Check`;
    const ifName = `${prefix} Needed?`;
    const callName = `${prefix} Call`;
    const parseName = `${prefix} Parse`;
    const retIfName = `${prefix} Return?`;
    const retCallName = `${prefix} Return Call`;
    const mergeName = `${prefix} Merge`;

    const checkNode = {
      parameters: {
        jsCode:
          "const S=$('Init Seats').first().json||{};\n" +
          "const AF=(()=>{try{return $('Accept Final').first().json.acc;}catch(e){return null;}})();\n" +
          "const M={};try{$('Accept Models').all().forEach(i=>{const x=i.json;if(x&&x.seat)M[x.seat]=x;});}catch(e){}\n" +
          "const POSTURE=(T=>{const __K='POSTURE Accept Build',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Build entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})($('Shared Library').params.jsCode);\n" +
          selectSeatCode + "\n" +
          "const items=$input.all();\n" +
          "const todo=[];\n" +
          "for(const seat of wantSeats){\n" +
          " const ex=AF&&Array.isArray(AF.seats)?AF.seats.find(x=>x&&x.seat===seat):null;\n" +
          " if(ex)continue;\n" +
          " const row=M[seat];if(!row||!row.api_model)continue;\n" +
          " const p=String(row.provider||'').trim().toLowerCase();\n" +
          " const fam=p==='google'?'gemini':(p==='xai'||p==='x-ai')?'grok':p==='xiaomi'?'mimo':(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter';\n" +
          " const mt=Math.max(Number(row.max_tokens)||0,8000);\n" +
          " const body={model:row.api_model,max_tokens:mt,messages:[{role:'user',content:POSTURE.PROMPT}]};\n" +
          " todo.push({seat,fam,api_model:row.api_model,body});\n" +
          "}\n" +
          "if(!todo.length)return [{json:{needs_accept:false,pass_items:items.map(x=>x.json)}}];\n" +
          "return todo.map(t=>({json:{needs_accept:true,...t,pass_items:items.map(x=>x.json)}}));"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] - 240, pos[1]],
      id: crypto.randomUUID(),
      name: checkName
    };

    const ifNode = {
      parameters: {
        conditions: {
          combinator: 'and',
          conditions: [{ id: crypto.randomUUID(), leftValue: '={{ $json.needs_accept === true }}', operator: { operation: 'true', singleValue: true, type: 'boolean' }, rightValue: '' }],
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 1 }
        },
        options: {}
      },
      type: 'n8n-nodes-base.if',
      typeVersion: 2,
      position: [pos[0] - 180, pos[1]],
      id: crypto.randomUUID(),
      name: ifName
    };

    const callNode = makeDirectExecNode(callName, [pos[0] - 120, pos[1] - 60], {
      famExpr: '={{ $json.fam }}',
      modelExpr: '={{ $json.api_model }}',
      bodyExpr: '={{ $json.body }}',
      cacheKeyExpr: '={{ ($(\'Init Seats\').first().json.run_token || $execution.id) + \':accept:\' + $json.seat }}',
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: prefix.toLowerCase().replace(/\s+/g, '_'),
      onError: 'continueRegularOutput'
    });

    const parseNode = {
      parameters: {
        jsCode:
          "const POSTURE=(T=>{const __K='POSTURE Accept Check',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Check entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})($('Shared Library').params.jsCode);\n" +
          `const reqs=$('${checkName}').all().map(x=>x.json);\n` +
          "const reps=$input.all().map(x=>x.json);\n" +
          "return reqs.map((q,i)=>{const r=reps[i]||{};const e=POSTURE.env(r);const first=e.ok?POSTURE.check(e.text):{status:'ERROR',faults:['call failed: '+e.why],lines:{},accept_line:false};\n" +
          " const ret=first.status==='FAULT';\n" +
          " const retBody=ret?{...q.body,messages:q.body.messages.concat([{role:'assistant',content:e.text||''},{role:'user',content:POSTURE.RET(first.faults)}])}:null;\n" +
          " return {json:{seat:q.seat,fam:q.fam,api_model:q.api_model,first:{...first,text:e.ok?e.text:null},ret,ret_body:retBody}};\n" +
          "});"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] - 60, pos[1] - 60],
      id: crypto.randomUUID(),
      name: parseName
    };

    const retIfNode = {
      parameters: {
        conditions: {
          combinator: 'and',
          conditions: [{ id: crypto.randomUUID(), leftValue: '={{ $json.ret === true }}', operator: { operation: 'true', singleValue: true, type: 'boolean' }, rightValue: '' }],
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 1 }
        },
        options: {}
      },
      type: 'n8n-nodes-base.if',
      typeVersion: 2,
      position: [pos[0], pos[1] - 60],
      id: crypto.randomUUID(),
      name: retIfName
    };

    const retCallNode = makeDirectExecNode(retCallName, [pos[0] + 60, pos[1] - 120], {
      famExpr: '={{ $json.fam }}',
      modelExpr: '={{ $json.api_model }}',
      bodyExpr: '={{ $json.ret_body }}',
      cacheKeyExpr: '={{ ($(\'Init Seats\').first().json.run_token || $execution.id) + \':accept:\' + $json.seat }}',
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: prefix.toLowerCase().replace(/\s+/g, '_') + '_ret',
      onError: 'continueRegularOutput'
    });

    const mergeNode = {
      parameters: {
        jsCode:
          "const POSTURE=(T=>{const __K='POSTURE Accept Final',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Final entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})($('Shared Library').params.jsCode);\n" +
          "const AF=(()=>{try{return $('Accept Final').first().json.acc;}catch(e){return {seats:[]};}})();\n" +
          `const chk=$('${checkName}').all().map(x=>x.json);\n` +
          "const pass=(chk[0]&&chk[0].pass_items)||[];\n" +
          "const newSeats=[];\n" +
          `let parsed=[];try{if($('${parseName}').isExecuted)parsed=$('${parseName}').all().map(x=>x.json);}catch(e){parsed=[];}\n` +
          `let retReps=[];try{if($('${retCallName}').isExecuted)retReps=$('${retCallName}').all().map(x=>x.json);}catch(e){retReps=[];}\n` +
          "let rk=0;\n" +
          "for(const p of parsed){\n" +
          " let r2=null;\n" +
          " if(p.ret){const rr=retReps[rk++]||{};const e=POSTURE.env(rr);r2={...(e.ok?POSTURE.check(e.text):{status:'ERROR',faults:['call failed: '+e.why],lines:{},accept_line:false}),text:e.ok?e.text:null};}\n" +
          " const status=POSTURE.final(p.first,r2);\n" +
          " const use=r2&&(status==='ACCEPT_ON_RETURN'||status==='HEDGE_ON_RETURN')?r2:p.first;\n" +
          " const exchange=[{role:'user',content:POSTURE.PROMPT},{role:'assistant',content:p.first.text||''}].concat(r2?[{role:'user',content:POSTURE.RET(p.first.faults)},{role:'assistant',content:r2.text||''}]:[]);\n" +
          " newSeats.push({seat:p.seat,role:'judge',api_model:p.api_model,fam:p.fam,status,placed:POSTURE.PLACED.indexOf(status)>=0,lines:use.lines||{},exchange});\n" +
          "}\n" +
          "const mergedSeats=(AF.seats||[]).concat(newSeats);\n" +
          "return pass.length?pass.map(j=>({json:{...j,lazy_acc:{seats:mergedSeats}}})):[{json:{lazy_acc:{seats:mergedSeats}}}];"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] + 120, pos[1]],
      id: crypto.randomUUID(),
      name: mergeName
    };

    addNode(checkNode);
    addNode(ifNode);
    addNode(callNode);
    addNode(parseNode);
    addNode(retIfNode);
    addNode(retCallNode);
    addNode(mergeNode);

    wf.connections[checkName] = { main: [[{ node: ifName, type: 'main', index: 0 }]] };
    wf.connections[ifName] = {
      main: [
        [{ node: callName, type: 'main', index: 0 }],
        [{ node: mergeName, type: 'main', index: 0 }]
      ]
    };
    wf.connections[callName] = { main: [[{ node: parseName, type: 'main', index: 0 }]] };
    wf.connections[parseName] = { main: [[{ node: retIfName, type: 'main', index: 0 }]] };
    wf.connections[retIfName] = {
      main: [
        [{ node: retCallName, type: 'main', index: 0 }],
        [{ node: mergeName, type: 'main', index: 0 }]
      ]
    };
    wf.connections[retCallName] = { main: [[{ node: mergeName, type: 'main', index: 0 }]] };
    wf.connections[mergeName] = { main: [[{ node: downstreamNode, type: 'main', index: 0 }]] };

    if (onBranchSourceNode != null) {
      wf.connections[onBranchSourceNode].main[onBranchIndex] = [{ node: checkName, type: 'main', index: 0 }];
    }

    return { checkName, mergeName };
  }

  // Lazy Accept 1: Reserve Needed? -> [true] -> Lazy Accept Reserve -> Reserve Build
  {
    const rbNode = nodeMap().get('Reserve Build');
    const la = addLazyAcceptSubchain({
      prefix: 'Lazy Accept Reserve',
      pos: [rbNode.position[0] - 80, rbNode.position[1] - 200],
      selectSeatCode: "const wantSeats=S.panel_reserve?[S.panel_reserve]:[];",
      downstreamNode: 'Reserve Build',
      onBranchSourceNode: 'Reserve Needed?',
      onBranchIndex: 0
    });
    if (!rbNode.parameters.jsCode.includes("A=$('Accept Final').first().json.acc;")) {
      throw new Error('Reserve Build missing Accept Final anchor for Lazy Accept');
    }
    rbNode.parameters.jsCode = `if(false){$("${la.mergeName}");}\n` + rbNode.parameters.jsCode.replace(
      "A=$('Accept Final').first().json.acc;",
      `A=(()=>{try{if($('${la.mergeName}').isExecuted)return $('${la.mergeName}').first().json.lazy_acc;}catch(e){}return $('Accept Final').first().json.acc;})();`
    );
  }

  // Lazy Accept 2: Panel Cure Check -> Lazy Accept Early Alt -> Early Alternate Build
  {
    const eaNode = nodeMap().get('Early Alternate Build');
    const altBuildNode = nodeMap().get('Alternate Build');
    const pccConns = wf.connections['Panel Cure Check'].main[0];
    const eaEdgeIdx = pccConns.findIndex(x => x.node === 'Early Alternate Build');
    if (eaEdgeIdx < 0) throw new Error('Panel Cure Check missing Early Alternate Build edge');
    const la = addLazyAcceptSubchain({
      prefix: 'Lazy Accept Early Alt',
      pos: [eaNode.position[0] - 80, eaNode.position[1] - 220],
      selectSeatCode:
        "const RS=$('Resolve Seats').first().json||{};" +
        "const wantSeats=(RS.alternates||[]).slice(0,2).map(x=>x.seat);",
      downstreamNode: 'Early Alternate Build',
      onBranchSourceNode: null,
      onBranchIndex: null
    });
    pccConns[eaEdgeIdx] = { node: la.checkName, type: 'main', index: 0 };
    eaNode.parameters.jsCode = `if(false){$("${la.mergeName}");$("Lazy Accept Reserve Merge");}\n` + eaNode.parameters.jsCode;
    altBuildNode.parameters.jsCode = `if(false){$("${la.mergeName}");$("Lazy Accept Reserve Merge");}\n` + altBuildNode.parameters.jsCode;
  }

  // Lazy Accept 3: Alternate Build -> Lazy Accept Alt (before Alternate Calls? OR right between Alternate Calls? true -> Alternate Call openrouter)
  {
    const acNode = nodeMap().get('Alternate Call openrouter');
    const altNode = nodeMap().get('Alternate Build');
    const la = {
      checkName: 'Lazy Accept Alt Check',
      ifName: 'Lazy Accept Alt Needed?',
      callName: 'Lazy Accept Alt Call',
      mergeName: 'Lazy Accept Alt Merge'
    };
    const pos = acNode.position;
    const checkNode = {
      parameters: {
        jsCode:
          "const items=$input.all();\n" +
          "const AF=(()=>{try{if($('Lazy Accept Early Alt Merge').isExecuted)return $('Lazy Accept Early Alt Merge').first().json.lazy_acc;}catch(e){}try{if($('Lazy Accept Reserve Merge').isExecuted)return $('Lazy Accept Reserve Merge').first().json.lazy_acc;}catch(e){}try{return $('Accept Final').first().json.acc;}catch(e){return {seats:[]};}})();\n" +
          "const POSTURE=(T=>{const __K='POSTURE Accept Build',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Build entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})($('Shared Library').params.jsCode);\n" +
          "const todo=[];\n" +
          "items.forEach((it,idx)=>{const a=it.json&&it.json.alt;if(!a||a.skip)return;const s=a.pool_seat||a.seat;if(a.posture&&a.posture.placed)return;const ex=AF&&Array.isArray(AF.seats)?AF.seats.find(x=>x&&x.seat===s&&x.placed):null;if(ex)return;todo.push({alt_idx:idx,seat:s,fam:a.fam||'openrouter',api_model:a.api_model,body:{model:a.api_model,max_tokens:8000,messages:[{role:'user',content:POSTURE.PROMPT}]}});});\n" +
          "if(!todo.length)return [{json:{needs_accept:false,AF}}];\n" +
          "return todo.map(t=>({json:{needs_accept:true,...t,AF}}));"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] - 240, pos[1]],
      id: crypto.randomUUID(),
      name: la.checkName
    };
    const ifNode = {
      parameters: {
        conditions: { combinator: 'and', conditions: [{ id: crypto.randomUUID(), leftValue: '={{ $json.needs_accept === true }}', operator: { operation: 'true', singleValue: true, type: 'boolean' }, rightValue: '' }], options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 1 } },
        options: {}
      },
      type: 'n8n-nodes-base.if',
      typeVersion: 2,
      position: [pos[0] - 180, pos[1]],
      id: crypto.randomUUID(),
      name: la.ifName
    };
    const callNode = makeDirectExecNode(la.callName, [pos[0] - 120, pos[1] - 60], {
      famExpr: '={{ $json.fam }}',
      modelExpr: '={{ $json.api_model }}',
      bodyExpr: '={{ $json.body }}',
      cacheKeyExpr: '={{ ($(\'Init Seats\').first().json.run_token || $execution.id) + \':accept:\' + $json.seat }}',
      convIdExpr: '={{ "odv1-" + $execution.id }}',
      stageExpr: 'lazy_accept_alt',
      onError: 'continueRegularOutput'
    });
    const mergeNode = {
      parameters: {
        jsCode:
          "const POSTURE=(T=>{const __K='POSTURE Accept Check',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Check entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})($('Shared Library').params.jsCode);\n" +
          "const orig=$('Alternate Build').all();\n" +
          "const chks=$('Lazy Accept Alt Check').all().map(x=>x.json);\n" +
          "let reps=[];try{if($('Lazy Accept Alt Call').isExecuted)reps=$('Lazy Accept Alt Call').all().map(x=>x.json);}catch(e){reps=[];}\n" +
          "const bySeat={};\n" +
          "const af=chks[0]&&chks[0].AF&&Array.isArray(chks[0].AF.seats)?chks[0].AF.seats:[];\n" +
          "af.forEach(s=>{if(s&&s.seat&&s.placed)bySeat[s.seat]=s;});\n" +
          "chks.forEach((c,i)=>{if(!c.needs_accept)return;const r=reps[i]||{};const e=POSTURE.env(r);const chk=e.ok?POSTURE.check(e.text):{status:'ERROR',lines:{},faults:[]};bySeat[c.seat]={seat:c.seat,status:chk.status,placed:(chk.status==='ACCEPT'||chk.status==='HEDGE'),lines:chk.lines||{},exchange:[{role:'user',content:POSTURE.PROMPT},{role:'assistant',content:e.text||''}]};});\n" +
          "return orig.map(it=>{const j=JSON.parse(JSON.stringify(it.json));const a=j.alt;if(!a||a.skip||(a.posture&&a.posture.placed))return {json:j};const s=a.pool_seat||a.seat;const acc=bySeat[s];if(acc&&acc.placed&&Array.isArray(acc.exchange)){const b=a.body;if(Array.isArray(b.contents))b.contents=acc.exchange.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})).concat(b.contents);else if(Array.isArray(b.messages)){const sys=b.messages.filter(m=>m.role==='system');const rest=b.messages.filter(m=>m.role!=='system');b.messages=sys.concat(acc.exchange,rest);}a.posture={status:acc.status,placed:true,lines:acc.lines||{}};}return {json:j};});"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] - 60, pos[1]],
      id: crypto.randomUUID(),
      name: la.mergeName
    };
    addNode(checkNode);
    addNode(ifNode);
    addNode(callNode);
    addNode(mergeNode);

    wf.connections['Alternate Calls?'].main[0] = [{ node: la.checkName, type: 'main', index: 0 }];
    wf.connections[la.checkName] = { main: [[{ node: la.ifName, type: 'main', index: 0 }]] };
    wf.connections[la.ifName] = { main: [[{ node: la.callName, type: 'main', index: 0 }], [{ node: la.mergeName, type: 'main', index: 0 }]] };
    wf.connections[la.callName] = { main: [[{ node: la.mergeName, type: 'main', index: 0 }]] };
    wf.connections[la.mergeName] = { main: [[{ node: 'Alternate Call openrouter', type: 'main', index: 0 }]] };
  }

  // Lazy Accept 4: before Build Independent Verdict (for single_judge when unaccepted)
  {
    const bdv = nodeMap().get('Build Independent Verdict');
    const la = addLazyAcceptSubchain({
      prefix: 'Lazy Accept SJ',
      pos: [bdv.position[0] - 260, bdv.position[1]],
      selectSeatCode: "const wantSeats=S.single_judge?[S.single_judge]:[];",
      downstreamNode: 'Build Independent Verdict',
      onBranchSourceNode: null,
      onBranchIndex: null
    });
    if (!bdv.parameters.jsCode.includes("A=$('Accept Final').first().json.acc;")) {
      throw new Error('Build Independent Verdict missing Accept Final anchor for Lazy Accept');
    }
    bdv.parameters.jsCode = `if(false){$("${la.mergeName}");}\n` + bdv.parameters.jsCode.replace(
      "A=$('Accept Final').first().json.acc;",
      `A=(()=>{try{if($('${la.mergeName}').isExecuted)return $('${la.mergeName}').first().json.lazy_acc;}catch(e){}return $('Accept Final').first().json.acc;})();`
    );
  }

  // Pass Panel Reserve direct state to Child 1 via Alternate Pass Call pass.h
  {
    const apc = nodeMap().get('Alternate Pass Call');
    if (!apc || !apc.parameters || !apc.parameters.workflowInputs || !apc.parameters.workflowInputs.value || typeof apc.parameters.workflowInputs.value.pass !== 'string') {
      throw new Error('Missing Alternate Pass Call workflowInputs.value.pass');
    }
    const anchor = '"Panel Reserve openrouter": ($("Panel Reserve openrouter").isExecuted ? { ran: true, items: $("Panel Reserve openrouter").all().map(i => i.json) } : { ran: false, items: [] }),';
    if (!apc.parameters.workflowInputs.value.pass.includes(anchor)) {
      throw new Error('Alternate Pass Call missing Panel Reserve openrouter pass.h anchor');
    }
    apc.parameters.workflowInputs.value.pass = apc.parameters.workflowInputs.value.pass.replace(
      anchor,
      anchor + ' "Panel Reserve direct": ($("Panel Reserve direct").isExecuted ? { ran: true, items: $("Panel Reserve direct").all().map(i => i.json) } : { ran: false, items: [] }),'
    );
    const oldApcQr =
      "(function(body,TXT){const QR_AT='DEBATE TRANSCRIPT\\n\\n=== ';const ins=u=>{const k=String(u).indexOf(QR_AT);if(k<0)throw new Error('a judge body holds no transcript anchor');return u.slice(0,k)+TXT+'\\n\\n'+u.slice(k);};\n" +
      " const b=JSON.parse(JSON.stringify(body));const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(p=>p&&typeof p.text==='string'&&p.text.includes(QR_AT));if(!p)throw new Error('a judge body holds no transcript anchor');p.text=ins(p.text);return b;} }throw new Error('a judge body has no user message');})";
    const newApcQrExpr =
      "(function(body,TXT){if(!TXT)return body;const ANCHOR='DEBATE TRANSCRIPT\\n\\n';const ins=u=>{const s=String(u);if(!s.includes(ANCHOR))throw new Error('a judge body holds no transcript anchor');return s.replace(/\\s+$/,'')+'\\n\\n'+TXT;};const b=JSON.parse(JSON.stringify(body));if(Array.isArray(b.contents)){for(let i=b.contents.length-1;i>=0;i--){const x=b.contents[i];if(!x||x.role!=='user'||!Array.isArray(x.parts))continue;const p=x.parts.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;} }throw new Error('a gemini judge body holds no transcript anchor');}const m=b.messages;if(!Array.isArray(m))throw new Error('a judge body has no messages or contents');for(let i=m.length-1;i>=0;i--){const x=m[i];if(!x||x.role!=='user')continue;if(typeof x.content==='string'&&x.content.includes(ANCHOR)){x.content=ins(x.content);return b;}if(Array.isArray(x.content)){const p=x.content.find(pt=>pt&&typeof pt.text==='string'&&pt.text.includes(ANCHOR));if(p){p.text=ins(p.text);return b;} } }throw new Error('a judge body holds no user transcript message');})";
    if (!apc.parameters.workflowInputs.value.pass.includes(oldApcQr)) {
      throw new Error('Alternate Pass Call missing old qrAdd copy');
    }
    apc.parameters.workflowInputs.value.pass = apc.parameters.workflowInputs.value.pass.replace(oldApcQr, newApcQrExpr);
  }

  assertNoAdjacentBracesInExpr(wf, 'wf_main_rev13_candidate');
}

function main() {
  fs.mkdirSync(CAND, { recursive: true });

  const liveMain = readJson(LIVE_MAIN);
  const { ops } = buildPatchOps(liveMain);

  const libNode = liveMain.nodes.find(n => n.name === 'Shared Library');
  const { lines: libLines } = splitLib(libNode.parameters.jsCode);

  const patchDoc = {
    package: 'REV13-COST-DIRECT',
    note: 'Direct 6-provider routing, DeepSeek Synthesis, Option 1 trims (flag-gated), Prompt caching repairs, and Token accounting',
    expect_base_versionId: liveMain.versionId,
    ops
  };
  fs.writeFileSync(PATCH_OUT, JSON.stringify(patchDoc, null, 2).replace(/\r\n/g, '\n') + '\n', 'utf8');

  // Phase 1: run repack_lib cleanly from LIVE_MAIN -> MAIN_OUT + CHILD_CAND -> unpacked dirs!
  const ledger = repack(LIVE_MAIN, PATCH_OUT, MAIN_OUT, CHILD_CAND, null);
  console.log('repack ledger:', JSON.stringify({
    lib_lines_changed: ledger.lib_lines_changed.length,
    nodes_changed: ledger.nodes_changed.length,
    map_sources_changed: ledger.map_sources_changed.length,
    new_computed_dollar: ledger.nodes_changed.some(x => x.new_computed_dollar > 0) || ledger.map_sources_changed.some(x => x.new_computed_dollar > 0)
  }));
  if (ledger.nodes_changed.some(x => x.new_computed_dollar > 0) || ledger.map_sources_changed.some(x => x.new_computed_dollar > 0)) {
    throw new Error('New computed $() detected during repack!');
  }

  // Phase 2: apply structural Switch / ExecuteWorkflow / Primer / Lazy Accept transforms on MAIN_OUT
  const candWf = readJson(MAIN_OUT);
  applyStructuralRev13(candWf, liveMain);
  const candStr = JSON.stringify(candWf, null, 2).replace(/\r\n/g, '\n').replace(/\u2014/g, '\\u2014');
  if (/\u2014/.test(candStr) || /\r/.test(candStr)) throw new Error('Hygiene violation in final main JSON');
  fs.writeFileSync(MAIN_OUT, candStr + '\n', 'utf8');

  // Phase 3: run unpack V1..V5 on BOTH final MAIN_OUT and CHILD_CAND!
  const unMain = unpack(MAIN_OUT, path.join(CAND, 'unpacked_wf_main_rev13_candidate'));
  if (!unMain.report.ok) {
    throw new Error('Main unpack verification FAILED: ' + JSON.stringify(unMain.report.failures));
  }
  const unChild = unpack(CHILD_CAND, path.join(CAND, 'unpacked_wf_child_rev13_candidate'), { libFrom: MAIN_OUT });
  if (!unChild.report.ok) {
    throw new Error('Child unpack verification FAILED: ' + JSON.stringify(unChild.report.failures));
  }

  // Phase 4: generate revert_main_rev13.json with full pre-edit node/connection snapshots
  const changedSet = new Set(ledger.nodes_changed.map(x => x.node));
  const candNodeNames = new Set(candWf.nodes.map(n => n.name));
  const liveNodeNames = new Set(liveMain.nodes.map(n => n.name));
  const addedNodes = [...candNodeNames].filter(n => !liveNodeNames.has(n));
  const modifiedNodes = candWf.nodes
    .filter(n => liveNodeNames.has(n.name))
    .filter(n => JSON.stringify(n) !== JSON.stringify(liveMain.nodes.find(x => x.name === n.name)))
    .map(n => n.name);

  const revertDoc = {
    package: 'REV13-COST-DIRECT',
    workflow: liveMain.id,
    name: liveMain.name,
    versionId: liveMain.versionId,
    base_file: 'live_snapshots/wf_main_rev12_readback.json',
    base_file_sha256: sha256File(LIVE_MAIN),
    cand_file: 'candidate/wf_main_rev13_candidate.json',
    cand_file_sha256: sha256File(MAIN_OUT),
    added_nodes: addedNodes,
    modified_nodes: modifiedNodes,
    lib_lines_changed: ledger.lib_lines_changed,
    repack_nodes_changed: [...changedSet],
    base_snapshot_nodes: modifiedNodes.map(nm => liveMain.nodes.find(x => x.name === nm)),
    base_snapshot_connections: liveMain.connections,
    note: 'Apply base_snapshot to live Main moMxiV4Irg1uRBZN or restore from live_snapshots/wf_main_rev12_readback.json'
  };
  const revStr = JSON.stringify(revertDoc, null, 2).replace(/\r\n/g, '\n').replace(/\u2014/g, '\\u2014');
  fs.writeFileSync(REVERT_OUT, revStr + '\n', 'utf8');

  console.log('SUCCESS build_rev13_main.js:', {
    main_nodes: candWf.nodes.length,
    added_nodes: addedNodes.length,
    modified_nodes: modifiedNodes.length,
    unpack_main_ok: unMain.report.ok,
    unpack_child_ok: unChild.report.ok,
    lib_sha16: unMain.report.lib_sha16
  });
}

main();
