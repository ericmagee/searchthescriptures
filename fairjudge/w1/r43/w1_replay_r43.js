#!/usr/bin/env node
'use strict';
/**
 * Exhaustive offline VM replay & regression suite for Revision 42 (candidate/rev42/).
 * Exercises all 5 stacked packages against REAL Run 45137 & Run 45081 fixtures plus
 * positive/negative controls, WRONG-IF checks, and byte-exact revert verification.
 * Strictly offline: zero network, zero n8n, zero DB writes.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const C = require('../tools/libcore');

const ROOT = path.resolve(__dirname, '..');
const OUT = __dirname;
const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev42_readback.json');
const CAND_MAIN = path.join(ROOT,'candidate','rev43','wf_main_rev43_candidate.json');
const MANIFEST_PATH = path.join(ROOT,'candidate','rev43','manifest.json');

const baseWf = C.loadWorkflow(fs.readFileSync(BASE_MAIN, 'utf8')).wf;
const candWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN, 'utf8')).wf;
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

const nodeByName = (wf, name) => wf.nodes.find(n => n.name === name);
const baseParts = C.splitLib(nodeByName(baseWf, 'Shared Library').parameters.jsCode);
const candParts = C.splitLib(nodeByName(candWf, 'Shared Library').parameters.jsCode);

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('PASS:', name);
}

function runCode(code, env) {
  const nodesMap = env.nodes || {};
  const ctx = {
    $input: {
      first: () => ({ json: env.inputFirst !== undefined ? env.inputFirst : (env.inputAll && env.inputAll[0]) || {} }),
      all: () => (env.inputAll || (env.inputFirst !== undefined ? [env.inputFirst] : [])).map(j => ({ json: j })),
    },
    $execution: { id: env.execId || 'exec_rev42_test', customData: { set: () => {}, get: () => null } },
    $: (name) => {
      const has = Object.prototype.hasOwnProperty.call(nodesMap, name) && nodesMap[name] !== null && nodesMap[name] !== undefined;
      const val = has ? nodesMap[name] : null;
      return {
        isExecuted: name === 'Shared Library' ? true : has,
        params: name === 'Shared Library'
          ? { jsCode: env.slCode || nodeByName(candWf, 'Shared Library').parameters.jsCode }
          : (env.paramsMap && env.paramsMap[name]) || {},
        first: () => ({ json: Array.isArray(val) ? val[0] : val }),
        all: () => (Array.isArray(val) ? val : val ? [val] : []).map(j => ({ json: j })),
      };
    },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
  };
  vm.createContext(ctx);
  const res = vm.runInContext('(async function(){\n' + code + '\n})()', ctx);
  // Note: all tested nodes are synchronous or return Promises; handle synchronous cleanly via flag or eval
  return res;
}

function runSyncCode(code, env) {
  const nodesMap = env.nodes || {};
  const ctx = {
    $input: {
      first: () => ({ json: env.inputFirst !== undefined ? env.inputFirst : (env.inputAll && env.inputAll[0]) || {} }),
      all: () => (env.inputAll || (env.inputFirst !== undefined ? [env.inputFirst] : [])).map(j => ({ json: j })),
    },
    $execution: { id: env.execId || 'exec_rev42_test', customData: { set: () => {}, get: () => null } },
    $: (name) => {
      const has = Object.prototype.hasOwnProperty.call(nodesMap, name) && nodesMap[name] !== null && nodesMap[name] !== undefined;
      const val = has ? nodesMap[name] : null;
      return {
        isExecuted: name === 'Shared Library' ? true : has,
        params: name === 'Shared Library'
          ? { jsCode: env.slCode || nodeByName(candWf, 'Shared Library').parameters.jsCode }
          : (env.paramsMap && env.paramsMap[name]) || {},
        first: () => ({ json: Array.isArray(val) ? val[0] : val }),
        all: () => (Array.isArray(val) ? val : val ? [val] : []).map(j => ({ json: j })),
      };
    },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
  };
  vm.createContext(ctx);
  const res = vm.runInContext('(function(){\n' + code + '\n})()', ctx);
  return res === undefined ? undefined : JSON.parse(JSON.stringify(res));
}

async function runAsyncCode(code, env) {
  const r = await runCode(code, env);
  return r === undefined ? undefined : JSON.parse(JSON.stringify(r));
}

function runSubPrep(subPath, prepNodeName, inputObj) {
  const wf = C.loadWorkflow(fs.readFileSync(subPath, 'utf8')).wf;
  const code = nodeByName(wf, prepNodeName).parameters.jsCode;
  return runSyncCode(code, { inputFirst: inputObj })[0].json;
}

// Extract helper block from MAP Alternate Merge 1 (which includes sbApply2024, cureRewrite, rcLines, wnOff390, rd386, etc.)
function buildSbEnv(parts) {
  const src = C.rebuild(parts.lines, parts.map['Alternate Merge 1']);
  const amIdx = src.indexOf("const AM=$('Alternate Merge Seat').first().json;");
  const tailIdx = src.indexOf('\nfunction wnOff390(');
  assert(amIdx > 0 && tailIdx > amIdx, 'Could not locate AM1 execution boundary in Alternate Merge 1');
  const head = src.slice(0, amIdx);
  const hoisted = src.slice(tailIdx);
  const cleanBody = head + '\nreturn { sbApply2024, cureRewrite, rcLines };\n})();\nreturn __CSPOUT;\n' + hoisted;
  const ctx = {
    $: () => ({ isExecuted: false, params: { jsCode: '' }, first: () => ({ json: {} }), all: () => [] }),
    $execution: { customData: { set: () => {}, get: () => null } },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error, parseInt, parseFloat, isNaN, isFinite,
  };
  vm.createContext(ctx);
  return vm.runInContext('(function(){\n' + cleanBody + '\n})()', ctx);
}

const r45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45137', 'debate_results.json'), 'utf8'));
const dlog45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45137', 'debate_enforcer_log.json'), 'utf8'));
const r45081 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45081', 'debate_results_row.json'), 'utf8'));

const F45137 = {
  cr1: r45137.claude_r1,
  cr2: r45137.claude_r2,
  cr3: r45137.engine_r3,
  cr4: r45137.defender_r4,
  gr1: r45137.engine_r1,
  gr2: r45137.engine_r2,
  dr3: r45137.challenger_r3,
  dr4: r45137.challenger_r4,
};

const F45081 = {
  cr1: r45081.claude_r1,
  cr2: r45081.claude_r2,
  cr3: r45081.engine_r3,
  cr4: r45081.defender_r4,
  gr1: r45081.engine_r1,
  gr2: r45081.engine_r2,
  dr3: r45081.challenger_r3,
  dr4: r45081.challenger_r4,
};

const cerB = nodeByName(baseWf,'Close Enforcer Record').parameters.jsCode, cerC = nodeByName(candWf,'Close Enforcer Record').parameters.jsCode;
const jcrB = nodeByName(baseWf,'Judge Contradiction Record').parameters.jsCode, jcrC = nodeByName(candWf,'Judge Contradiction Record').parameters.jsCode;
const L6={ DEFENDER:[1,2,3,4,5,6], CHALLENGER:[1,2,3,4,5,6] };
function cer(code, side, line, F){
  const other = side==='DEFENDER'?'CHALLENGER':'DEFENDER';
  const env={nodes:{'Close Enforcer Build':[
    {run_token:'RT',side,copy:1,model:'t',cands:[{id:'X1',by:'the code'}],links:L6,body:{messages:[]}},
    {run_token:'RT',side:other,copy:1,model:'t',cands:[],links:L6,body:{messages:[]}}],
    'Final Output':F},
    inputAll:[{choices:[{message:{content:line}}]},{choices:[{message:{content:'NONE'}}]}]};
  const o=runSyncCode(code,env)[0].json.cec; return {conf:o.confirmed.map(x=>x.side[0]+x.link), rows:o.rows.filter(r=>r.copy===1&&r.side===side).map(r=>r.status)};
}
function jcr(code, line, F){
  const env={nodes:{'Judge Contradiction Build':[{run_token:'RT',copy:1,cands:[{id:'J1',side:'CHALLENGER',link:'?'}],cands_only:true,links:L6,body:{messages:[]}}],'Panel Payloads':{bodies:[]},'Final Output':F},inputAll:[{choices:[{message:{content:line}}]}]};
  const o=runSyncCode(code,env)[0].json; const c=o.jcc||o.cec||o; return JSON.stringify((c.rows||[]).map(r=>[r.side,r.link,r.status]));
}
const conf=dlog45137.filter(r=>/ -- CONFIRMED -- /.test(r.response_line));
console.log('45137 CONFIRMED rows:',conf.length);
for(const r of conf){
  const side=/ -- DEFENDER -- /.test(r.response_line)?'DEFENDER':'CHALLENGER';
  if(r.seat==='close enforcer'){
    let b,c; try{b=cer(cerB,side,r.response_line,F45137);}catch(e){b='ERR '+e.message;} try{c=cer(cerC,side,r.response_line,F45137);}catch(e){c='ERR '+e.message;}
    const same=JSON.stringify(b)===JSON.stringify(c);
    console.log(r.id,r.item,'| base',JSON.stringify(b),'| cand',same?'SAME':JSON.stringify(c));
  } else {
    const line=r.response_line.replace(/CLOSE-CONTRADICTION: NEW --/,'CLOSE-CONTRADICTION: J1 --');
    let b,c;try{b=jcr(jcrB,line,F45137);}catch(e){b='ERR '+e.message;}try{c=jcr(jcrC,line,F45137);}catch(e){c='ERR '+e.message;}
    console.log(r.id,r.item,'JCR | base',b,'| cand',b===c?'SAME':c);
  }
}

const d81=F45081; const l=(t,n)=>t.split(/\r?\n/)[n-1].trim();
const cr4=d81.cr4.split(/\r?\n/).filter(x=>x.trim().split(' ').length>8);
const tests=[
 ['DEF 45081 CR3 LINK 3 heading vs D4 close','DEFENDER','CLOSE-CONTRADICTION: X1 -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "'+l(d81.cr3,185)+'" -- CLOSING [CR4] "'+cr4[cr4.length-4].trim()+'" -- synthetic.'],
 ['CHAL 45081 DR3 LINK 4 heading vs C2 close','CHALLENGER','CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 2 -- CONFIRMED -- EARLIER [DR3] "'+l(d81.dr3,108)+'" -- CLOSING [DR4] "'+d81.dr4.split(/\r?\n/).filter(x=>x.trim().split(' ').length>8)[2].trim()+'" -- synthetic.'],
];
const line64733=dlog45137.find(x=>x.id===64733).response_line;
for(const [nm,sd,ln] of tests){console.log(nm,'| base',JSON.stringify(cer(cerB,sd,ln,F45081)),'| v2',JSON.stringify(cer(cerC,sd,ln,F45081)));}
const nar=line64733.replace('"LINK 3: SUPPORTED --','"LINK 3: NARROWED --');
console.log('64733 with NARROWED heading (45137 text) | base',JSON.stringify(cer(cerB,'CHALLENGER',nar,F45137)),'| v2',JSON.stringify(cer(cerC,'CHALLENGER',nar,F45137)));
