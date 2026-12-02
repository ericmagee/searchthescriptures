#!/usr/bin/env node
'use strict';
/**
 * Build Revision 19 (REV19-OBJ18E: Judge Enforcer Prompt-Caching Refactor) from live Revision 18 snapshots:
 *   Base Main : live_snapshots/wf_main_rev18_readback.json  (id: moMxiV4Irg1uRBZN)
 *   Base Child: live_snapshots/wf_child_rev14_readback.json (id: MqQHRl7mQQ0z8QdT)
 *
 * Strictly offline local staging only. Zero git/n8n/Supabase writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');
const { repack } = require('../../tools/repack_lib');
const { unpack } = require('../../tools/unpack_lib');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;
const SCRATCH_DIR = path.join(ROOT, 'scratch', 'rev19_obj18e_unpack');

const BASE_MAIN = path.join(ROOT, 'live_snapshots/wf_main_rev18_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots/wf_child_rev14_readback.json');

const sha256 = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
const sha16 = (s) => sha256(s).slice(0, 16);
const countOcc = (h, n) => {
  let c = 0;
  let i = -1;
  while ((i = h.indexOf(n, i + 1)) >= 0) c++;
  return c;
};
function computedDollar(code) {
  const out = [];
  for (const m of String(code || '').matchAll(/(?<![\w$.])\$\(\s*([^)\s][^)]{0,120})/g)) {
    const a = m[1];
    if (!/^(['"`])[^'"`$]*\1\s*$/.test(a.split(')')[0].trim()) && !/^(['"])(?:[^'"\\]|\\.)*\1/.test(a.trim())) {
      out.push(a.slice(0, 40));
    }
  }
  return out;
}

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
const baseMainLoaded = C.loadWorkflow(baseMainRaw);
const baseChildLoaded = C.loadWorkflow(baseChildRaw);
const baseMainWf = baseMainLoaded.wf;
const baseChildWf = baseChildLoaded.wf;
const baseLib = C.splitLib(baseMainWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode);
const baseLibSha16 = C.libSha16(baseLib.lines);

// Exact 8 Shared Library + 6 Main Code + 2 Child Code operations applied via tools/repack_lib.js
const coreOps = [];

// 1. LIB[3191]: split __REC515 into run-constant roundsPrefix() and batch-variable forCall(c) (PS only)
coreOps.push({
  id: '18E-LIB-3191',
  target: 'lib',
  lib_index: 3191,
  find: "return (ph()||rounds())+PS;};return {forCall,held:()=>ph()?rounds():null};}catch(e){const __m=String(e&&e.message||e).slice(0,200);return {forCall:()=>'THE ROUNDS IN FULL: (rounds not available: '+__m+')\\n\\n',held:()=>null};}})();",
  replace: "return PS;};return {forCall,roundsPrefix:()=>ph()||rounds(),held:()=>ph()?rounds():null};}catch(e){const __m=String(e&&e.message||e).slice(0,200);return {forCall:()=>'',roundsPrefix:()=>'THE ROUNDS IN FULL: (rounds not available: '+__m+')\\n\\n',held:()=>null};}})();"
});

// 2. LIB[3247]: Condition 1 (WALL-13358) + tweak D (WALL-13576/13577): split with '\n\n' between __JAGR and RULES, zero altered rule words
coreOps.push({
  id: '18E-LIB-3247',
  target: 'lib',
  lib_index: 3247,
  find: "messages:[{role:'system',content:SYS+__JAGR},{role:'user',content:RULES+'\\n\\n'+((typeof __REC515!=='undefined'&&__REC515)?__REC515.forCall(c):'')+c.map(x=>x.text+(Array.isArray(x.ids)&&x.ids.length>1?'\\nREPLY LINES DUE FOR THIS ITEM: '+x.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'')).join('\\n\\n')  }]",
  replace: "messages:[{role:'system',content:SYS+__JAGR+'\\n\\n'+RULES+'\\n\\n'+((typeof __REC515!=='undefined'&&__REC515&&__REC515.roundsPrefix)?__REC515.roundsPrefix():'')},{role:'user',content:((typeof __REC515!=='undefined'&&__REC515)?__REC515.forCall(c):'')+c.map(x=>x.text+(Array.isArray(x.ids)&&x.ids.length>1?'\\nREPLY LINES DUE FOR THIS ITEM: '+x.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'')).join('\\n\\n')  }]"
});

// 3. LIB[3405]: Judge Enforcer Record prompt_sent telemetry from messages[0] + messages[1]
coreOps.push({
  id: '18E-LIB-3405',
  target: 'lib',
  lib_index: 3405,
  find: "prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\\[THE ROUNDS IN FULL: \\d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\\]/,(a,h)=>h+'; prompt_tokens '+u+']'))(b.body.messages[1].content,(()=>{try{const p=R[ci].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null",
  replace: "prompt_sent:k===0?((s,t,u)=>{const m=String(s||'').match(/\\[THE ROUNDS IN FULL: \\d+ characters, md5 [0-9a-f]{8}; the same in every call of this run\\]/);const h=m?(u==null?m[0]:m[0].replace(/\\]$/,'; prompt_tokens '+u+']'))+'\\n\\n':'';return h+(u==null?t:t.replace(/(\\[THE ROUNDS IN FULL: \\d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\\]/,(a,x)=>x+'; prompt_tokens '+u+']'));})(b.body&&b.body.messages&&b.body.messages[0]&&b.body.messages[0].content,b.body.messages[1].content,(()=>{try{const p=R[ci].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null"
});

// 4-7. LIB[3915..3917, 3929]: Reread Build parses headerless messages[1] (with or without PS) and reuses JB[0].body.messages[0]
coreOps.push({
  id: '18E-LIB-3915',
  target: 'lib',
  lib_index: 3915,
  find: "const at=U0.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);",
  replace: "const at=/^ITEM [A-Z]+\\d+ \\(/.test(U0)?0:U0.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);"
});
coreOps.push({
  id: '18E-LIB-3916',
  target: 'lib',
  lib_index: 3916,
  find: "const piAt=RULES0.indexOf('\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt):RULES0;",
  replace: "const piAt=RULES0.indexOf('THE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt).replace(/\\n\\n$/,''):RULES0;"
});
coreOps.push({
  id: '18E-LIB-3917',
  target: 'lib',
  lib_index: 3917,
  find: "const ia=u.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm+2).replace(/^[^\\n]*\\n?/,'');",
  replace: "const ia=/^ITEM [A-Z]+\\d+ \\(/.test(u)?0:u.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('THE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm).replace(/^[^\\n]*\\n?/,'');"
});
coreOps.push({
  id: '18E-LIB-3929',
  target: 'lib',
  lib_index: 3929,
  find: "{role:'user',content:RULES+PS+'\\n\\n'+HEAD+'\\n\\n'+c.map(x=>x.text).join('\\n\\n')}",
  replace: "{role:'user',content:(RULES?RULES:'')+(PS?(RULES?PS:PS.replace(/^\\n\\n/,'')):'')+(RULES||PS?'\\n\\n':'')+HEAD+'\\n\\n'+c.map(x=>x.text).join('\\n\\n')}"
});

// 8. LIB[3941]: Reread Record prompt_sent telemetry from messages[0] + messages[1]
coreOps.push({
  id: '18E-LIB-3941',
  target: 'lib',
  lib_index: 3941,
  find: "prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\\[THE ROUNDS IN FULL: \\d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\\]/,(a,h)=>h+'; prompt_tokens '+u+']'))(String(b.body&&b.body.messages&&b.body.messages[1]&&b.body.messages[1].content||''),(()=>{try{const p=R[i].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null",
  replace: "prompt_sent:k===0?((s,t,u)=>{const m=String(s||'').match(/\\[THE ROUNDS IN FULL: \\d+ characters, md5 [0-9a-f]{8}; the same in every call of this run\\]/);const h=m?(u==null?m[0]:m[0].replace(/\\]$/,'; prompt_tokens '+u+']'))+'\\n\\n':'';return h+(u==null?t:t.replace(/(\\[THE ROUNDS IN FULL: \\d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\\]/,(a,x)=>x+'; prompt_tokens '+u+']'));})(b.body&&b.body.messages&&b.body.messages[0]&&b.body.messages[0].content,String(b.body&&b.body.messages&&b.body.messages[1]&&b.body.messages[1].content||''),(()=>{try{const p=R[i].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null"
});

// Shared REC516B placeholder-expander fragments
const OLD_REC_FRAG = "const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;";
const NEW_REC_FRAG = "const mi=b&&Array.isArray(b.messages)?b.messages.findIndex(x=>x&&typeof x.content==='string'&&RX.test(x.content)):-1;if(mi<0)return b;const u=b.messages[mi].content;const m=u.match(RX);";
const OLD_REC_MAP = "return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});";
const NEW_REC_MAP = "return Object.assign({},b,{messages:b.messages.map((x,i)=>i===mi?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});";

// Main Batch Code nodes (2 nodes)
for (const nm of ['Enforcer Batch Split', 'Enforcer Batch Rest Prep']) {
  coreOps.push({
    id: '18E-BATCH-' + nm.replace(/\s+/g, '_'),
    target: 'node',
    workflow: 'main',
    node: nm,
    find: OLD_REC_FRAG,
    replace: NEW_REC_FRAG
  });
  coreOps.push({
    id: '18E-BATCH-MAP-' + nm.replace(/\s+/g, '_'),
    target: 'node',
    workflow: 'main',
    node: nm,
    find: OLD_REC_MAP,
    replace: NEW_REC_MAP
  });
}

// Headerless Retry / Resend Build ops (Main + Child)
const OLD_RETRY_1 = "const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\\n\\n(?=ITEM [A-Z]\\d+ \\()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\\d+) \\(/)||[])[1]}));";
const NEW_RETRY_1 = "const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\\n\\n(?=ITEM [A-Z]\\d+ \\()/);const hasHead=parts.length>0&&!/^ITEM [A-Z]\\d+ \\(/.test(parts[0]);const head=hasHead?parts[0]:'';const its=(hasHead?parts.slice(1):parts).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\\d+) \\(/)||[])[1]}));";
const OLD_RETRY_2 = "content:head+'\\n\\n'+g.map(x=>x.t).join('\\n\\n')";
const NEW_RETRY_2 = "content:(head?head+'\\n\\n':'')+g.map(x=>x.t).join('\\n\\n')";

const OLD_RESEND_1 = "const u=String(b.body.messages[1].content||'');const at=u.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);";
const NEW_RESEND_1 = "const u=String(b.body.messages[1].content||'');const at=/^ITEM [A-Z]+\\d+ \\(/.test(u)?0:u.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);";
const OLD_RESEND_2 = "if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}";
const NEW_RESEND_2 = "if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('THE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi).replace(/\\n\\n$/,''):h0;}";
const OLD_RESEND_3 = "{role:'user',content:hdr0+'\\n\\n'+c.map(z=>z.txt).join('\\n\\n')}";
const NEW_RESEND_3 = "{role:'user',content:(hdr0?hdr0+'\\n\\n':'')+c.map(z=>z.txt).join('\\n\\n')}";

for (const [wfLbl, nm] of [
  ['main', 'Judge Enforcer Retry Build'],
  ['main', 'Alt Judge Enforcer Retry Build'],
  ['child', 'R2 Alt Judge Enforcer Retry Build']
]) {
  coreOps.push({
    id: '18E-RETRY1-' + wfLbl + '-' + nm.replace(/\s+/g, '_'),
    target: 'stub_upgrade',
    workflow: wfLbl,
    node: nm,
    find: OLD_RETRY_1,
    replace: NEW_RETRY_1
  });
  coreOps.push({
    id: '18E-RETRY2-' + wfLbl + '-' + nm.replace(/\s+/g, '_'),
    target: 'stub_upgrade',
    workflow: wfLbl,
    node: nm,
    find: OLD_RETRY_2,
    replace: NEW_RETRY_2
  });
}

for (const [wfLbl, nm] of [
  ['main', 'Judge Enforcer Resend Build'],
  ['main', 'Alt Judge Enforcer Resend Build'],
  ['child', 'R2 Alt Judge Enforcer Resend Build']
]) {
  coreOps.push({
    id: '18E-RESEND1-' + wfLbl + '-' + nm.replace(/\s+/g, '_'),
    target: 'stub_upgrade',
    workflow: wfLbl,
    node: nm,
    find: OLD_RESEND_1,
    replace: NEW_RESEND_1
  });
  coreOps.push({
    id: '18E-RESEND2-' + wfLbl + '-' + nm.replace(/\s+/g, '_'),
    target: 'stub_upgrade',
    workflow: wfLbl,
    node: nm,
    find: OLD_RESEND_2,
    replace: NEW_RESEND_2
  });
  coreOps.push({
    id: '18E-RESEND3-' + wfLbl + '-' + nm.replace(/\s+/g, '_'),
    target: 'stub_upgrade',
    workflow: wfLbl,
    node: nm,
    find: OLD_RESEND_3,
    replace: NEW_RESEND_3
  });
}

// executeWorkflow parameter patches (workflowInputs.value.body & cache_key) — applied cleanly after repack
const OLD_ALT_ROUNDS = "let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}";
const NEW_ALT_ROUNDS = "let r=null;try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(!r)try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}";

const workflowInputOps = [];
const mainNonAltEw = [
  'Judge Enforcer Retry Call openrouter',
  'Judge Enforcer Resend Call openrouter',
  'Enforcer Retry Call openrouter',
  'Enforcer Resend Call openrouter',
  'Reread Call openrouter'
];
const mainAltEw = [
  'Alt Judge Enforcer Call openrouter',
  'Alt Judge Enforcer Retry Call openrouter',
  'Alt Judge Enforcer Resend Call openrouter',
  'Alt Reread Call openrouter'
];
const childEw = [
  'R2 Alt Reread Call openrouter',
  'R2 Alt Judge Enforcer Call openrouter',
  'R2 Alt Judge Enforcer Retry Call openrouter',
  'R2 Alt Judge Enforcer Resend Call openrouter'
];

for (const nm of mainNonAltEw) {
  workflowInputOps.push({
    id: '18E-EW-BODY-main-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'main',
    node: nm,
    field: 'body',
    find: OLD_REC_FRAG,
    replace: NEW_REC_FRAG
  });
  workflowInputOps.push({
    id: '18E-EW-MAP-main-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'main',
    node: nm,
    field: 'body',
    find: OLD_REC_MAP,
    replace: NEW_REC_MAP
  });
}
for (const nm of mainAltEw) {
  workflowInputOps.push({
    id: '18E-EW-BODY-main-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'main',
    node: nm,
    field: 'body',
    find: OLD_REC_FRAG,
    replace: NEW_REC_FRAG
  });
  workflowInputOps.push({
    id: '18E-EW-ALT-main-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'main',
    node: nm,
    field: 'body',
    find: OLD_ALT_ROUNDS,
    replace: NEW_ALT_ROUNDS
  });
  workflowInputOps.push({
    id: '18E-EW-MAP-main-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'main',
    node: nm,
    field: 'body',
    find: OLD_REC_MAP,
    replace: NEW_REC_MAP
  });
}
for (const nm of childEw) {
  workflowInputOps.push({
    id: '18E-EW-BODY-child-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'child',
    node: nm,
    field: 'body',
    find: OLD_REC_FRAG,
    replace: NEW_REC_FRAG
  });
  workflowInputOps.push({
    id: '18E-EW-MAP-child-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: 'child',
    node: nm,
    field: 'body',
    find: OLD_REC_MAP,
    replace: NEW_REC_MAP
  });
}

// #683 Item 1: Unify Reread cache_key from ':reread' -> ':enforcer' (Main x2 + Child x1)
for (const [wfLbl, nm, oldCk, newCk] of [
  ['main', 'Reread Call openrouter', "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':reread' }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}"],
  ['main', 'Alt Reread Call openrouter', "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':reread' }}", "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}"],
  ['child', 'R2 Alt Reread Call openrouter', "={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':reread' }}", "={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':enforcer' }}"]
]) {
  workflowInputOps.push({
    id: '18E-CACHEKEY-' + wfLbl + '-' + nm.replace(/\s+/g, '_'),
    target: 'workflow_input',
    workflow: wfLbl,
    node: nm,
    field: 'cache_key',
    find: oldCk,
    replace: newCk
  });
}

const patchPath = path.join(OUT_DIR, 'patch_rev19_obj18e.json');
const outMain = path.join(OUT_DIR, 'wf_main_rev19_obj18e_candidate.json');
const outChild = path.join(OUT_DIR, 'wf_child_rev19_obj18e_candidate.json');
const outRevert = path.join(OUT_DIR, 'revert_rev19_obj18e.json');
const outDiffMd = path.join(OUT_DIR, 's1_verbatim_diffs.md');

const patchDoc = {
  package: 'rev19_obj18e',
  description: 'Revision 19 (REV19-OBJ18E): Condition-1 Judge Enforcer 2-message prompt-cache split + Main/Child REC516B & Retry/Resend/Reread + Reread cache_key unification (:reread -> :enforcer) + Main Alt rounds516 fallback (#673, #683)',
  expect_base_versionId: baseMainWf.versionId,
  expect_lib_sha16: baseLibSha16,
  ops: coreOps,
  workflow_input_ops: workflowInputOps
};
fs.writeFileSync(patchPath, JSON.stringify(patchDoc, null, 2) + '\n');

// Step A: Run tools/repack_lib.js on LIB + Code nodes
const ledger = repack(BASE_MAIN, patchPath, outMain, BASE_CHILD, outChild);

// Step B: Apply executeWorkflow workflowInputs.value patches deterministically onto repacked files
function applyWorkflowInputOps(targetPath, wfLabel, baseWf) {
  const raw = fs.readFileSync(targetPath, 'utf8');
  const loaded = C.loadWorkflow(raw);
  const wf = loaded.wf;
  const ops = workflowInputOps.filter((o) => o.workflow === wfLabel);
  const byNode = {};
  for (const op of ops) (byNode[op.node] = byNode[op.node] || []).push(op);

  const changed = [];
  for (const nm of Object.keys(byNode)) {
    const n = wf.nodes.find((x) => x.name === nm);
    if (!n || !n.parameters || !n.parameters.workflowInputs || !n.parameters.workflowInputs.value) {
      throw new Error(`Missing executeWorkflow node ${wfLabel}:${nm}`);
    }
    const baseNode = baseWf.nodes.find((x) => x.name === nm);
    const oldValObj = JSON.parse(JSON.stringify(baseNode.parameters.workflowInputs.value));
    const valObj = n.parameters.workflowInputs.value;
    const oldComputed = computedDollar(oldValObj.body || '').length;

    for (const op of byNode[nm]) {
      const cur = valObj[op.field];
      if (typeof cur !== 'string') throw new Error(`${op.id}: field ${op.field} is not a string on ${wfLabel}:${nm}`);
      const hits = countOcc(cur, op.find);
      if (hits !== 1) throw new Error(`${op.id} on ${wfLabel}:${nm}.${op.field}: expected 1 hit, got ${hits}`);
      valObj[op.field] = cur.split(op.find).join(op.replace);
    }

    const newComputed = computedDollar(valObj.body || '').length;
    if (newComputed > oldComputed) {
      throw new Error(`Computed $() increased on ${wfLabel}:${nm}: ${oldComputed} -> ${newComputed}`);
    }
    changed.push({
      workflow: wf.id,
      wfLabel,
      node: n.name,
      id: n.id,
      base_sha256: sha256(JSON.stringify(oldValObj)),
      cand_sha256: sha256(JSON.stringify(valObj)),
      base_workflowInputs_value: oldValObj,
      cand_workflowInputs_value: JSON.parse(JSON.stringify(valObj))
    });
  }
  const outText = JSON.stringify(loaded.wrapper ? { ...loaded.wrapper, workflow: wf } : wf, null, 0);
  fs.writeFileSync(targetPath, outText);
  return { wf, changed, outText };
}

const mainEwRes = applyWorkflowInputOps(outMain, 'main', baseMainWf);
const childEwRes = applyWorkflowInputOps(outChild, 'child', baseChildWf);

// Re-verify unpack & stub rebuild on final written candidate files
const vm = unpack(outMain, path.join(SCRATCH_DIR, 'main'));
const vc = unpack(outChild, path.join(SCRATCH_DIR, 'child'), { libFrom: outMain });
if (!vm.report.ok) throw new Error('Main unpack failed: ' + JSON.stringify(vm.report.failures));
if (!vc.report.ok) throw new Error('Child unpack failed: ' + JSON.stringify(vc.report.failures));

// Verify zero collateral mutations anywhere outside changed jsCode & changed workflowInputs.value
function verifyStrictDelta(baseWf, candWf, changedCodeNames, changedEwNames, label) {
  assert.strictEqual(baseWf.nodes.length, candWf.nodes.length, `${label}: node count changed`);
  assert.deepStrictEqual(baseWf.connections, candWf.connections, `${label}: connections changed`);
  const strip = (w) => JSON.stringify({
    ...w,
    connections: undefined,
    nodes: w.nodes.map((n) => {
      const p = { ...(n.parameters || {}) };
      if (changedCodeNames.has(n.name)) p.jsCode = '<changed-code>';
      if (changedEwNames.has(n.name)) {
        p.workflowInputs = { ...p.workflowInputs, value: '<changed-ew>' };
      }
      return { ...n, parameters: p };
    })
  });
  assert.strictEqual(strip(baseWf), strip(candWf), `${label}: unexpected mutation outside declared nodes`);
}

const mainCodeChanged = ledger.nodes_changed.filter((x) => x.workflow === baseMainWf.id);
const childCodeChanged = ledger.nodes_changed.filter((x) => x.workflow === baseChildWf.id);

verifyStrictDelta(
  baseMainWf,
  mainEwRes.wf,
  new Set(mainCodeChanged.map((x) => x.node)),
  new Set(mainEwRes.changed.map((x) => x.node)),
  'main'
);
verifyStrictDelta(
  baseChildWf,
  childEwRes.wf,
  new Set(childCodeChanged.map((x) => x.node)),
  new Set(childEwRes.changed.map((x) => x.node)),
  'child'
);

// Guardrail hygiene check on all edited lines, Code nodes, and executeWorkflow expressions
function checkHygiene() {
  const issues = [];
  const mw = mainEwRes.wf;
  const cw = childEwRes.wf;
  const ml = C.splitLib(mw.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode);
  const bl = baseLib;
  const cnt = (s, re) => (String(s || '').match(re) || []).length;

  if (cnt(ml.lines.join('\n'), /\u2014/g) > cnt(bl.lines.join('\n'), /\u2014/g)) {
    issues.push('introduced U+2014 in Shared Library');
  }
  for (const ch of ledger.lib_lines_changed) {
    const ln = ml.lines[ch.lib_index];
    const orig = bl.lines[ch.lib_index];
    if (/\r/.test(ln)) issues.push(`CR in LIB[${ch.lib_index}]`);
    if (cnt(ln, /\u2014/g) > cnt(orig, /\u2014/g)) issues.push(`U+2014 added in LIB[${ch.lib_index}]`);
    if (/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo|muse-spark)/i.test(ln) !== /(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo|muse-spark)/i.test(orig)) {
      issues.push(`S3 model literal change in LIB[${ch.lib_index}]`);
    }
    if (/reasoning_effort|thinking_level|budget_tokens/.test(ln)) {
      issues.push(`04.0 reasoning key in LIB[${ch.lib_index}]`);
    }
  }
  const allAdded = [
    ...coreOps.map((o) => o.replace),
    ...workflowInputOps.map((o) => o.replace)
  ].join('\n');
  if (/\r/.test(allAdded)) issues.push('CR in replacement strings');
  if (/\u2014/.test(allAdded)) issues.push('U+2014 in replacement strings');
  if (/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo|muse-spark)/i.test(allAdded)) {
    issues.push('S3 model literal in replacement strings');
  }
  if (/\b(?:reasoning_effort|thinking_level|budget_tokens)\b/i.test(allAdded)) {
    issues.push('04.0 reasoning key in replacement strings');
  }
  for (const [lbl, bwf, cwf] of [['main', baseMainWf, mw], ['child', baseChildWf, cw]]) {
    for (const cn of cwf.nodes) {
      const bn = bwf.nodes.find((x) => x.name === cn.name);
      const cj = (cn.parameters && cn.parameters.jsCode) || '';
      const bj = (bn.parameters && bn.parameters.jsCode) || '';
      if (cj !== bj && cn.name !== 'Shared Library') {
        if (/\r/.test(cj)) issues.push(`CR in ${lbl}:${cn.name}`);
        if (cnt(cj, /\u2014/g) > cnt(bj, /\u2014/g)) issues.push(`U+2014 added in ${lbl}:${cn.name}`);
      }
    }
  }
  if (issues.length) throw new Error('Hygiene failed: ' + issues.join('; '));
}
checkHygiene();

// Build self-contained revert_rev19_obj18e.json covering both Code jsCode and executeWorkflow workflowInputs.value
function buildWorkflowRevert(wfLabel, baseWf, candWf, codeChanged, ewChanged, baseFilePath, candFilePath) {
  const baseNodes = [];
  for (const ch of codeChanged) {
    const bn = baseWf.nodes.find((x) => x.name === ch.node);
    const cn = candWf.nodes.find((x) => x.name === ch.node);
    baseNodes.push({
      node: bn.name,
      id: bn.id,
      base_sha256: sha256(bn.parameters.jsCode || ''),
      cand_sha256: sha256(cn.parameters.jsCode || ''),
      base_len: (bn.parameters.jsCode || '').length,
      cand_len: (cn.parameters.jsCode || '').length,
      base_jsCode: bn.parameters.jsCode
    });
  }
  return {
    workflow: baseWf.id,
    name: baseWf.name,
    versionId: baseWf.versionId,
    base_file: path.relative(ROOT, baseFilePath).replace(/\\/g, '/'),
    base_file_sha256: sha256(fs.readFileSync(baseFilePath, 'utf8')),
    cand_file: path.relative(ROOT, candFilePath).replace(/\\/g, '/'),
    cand_file_sha256: sha256(fs.readFileSync(candFilePath, 'utf8')),
    nodes: baseNodes,
    workflow_input_nodes: ewChanged.map((x) => ({
      node: x.node,
      id: x.id,
      base_sha256: x.base_sha256,
      cand_sha256: x.cand_sha256,
      base_workflowInputs_value: x.base_workflowInputs_value
    }))
  };
}

const revertDoc = {
  package: 'rev19_obj18e',
  note: 'Revert = restore every node base_jsCode and workflow_input_nodes base_workflowInputs_value by node name and id in one write per workflow, then verify sha256 matches base_sha256.',
  main: buildWorkflowRevert('main', baseMainWf, mainEwRes.wf, mainCodeChanged, mainEwRes.changed, BASE_MAIN, outMain),
  child: buildWorkflowRevert('child', baseChildWf, childEwRes.wf, childCodeChanged, childEwRes.changed, BASE_CHILD, outChild)
};
fs.writeFileSync(outRevert, JSON.stringify(revertDoc, null, 1) + '\n');

// Verbatim diffs markdown (no em dashes, no CR)
function writeVerbatimDiffs() {
  const lines = [
    '# Revision 19 (REV19-OBJ18E) Verbatim Diffs (`s1_verbatim_diffs`)',
    '',
    `- **Base Main:** \`${path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/')}\` (\`versionId=${baseMainWf.versionId}\`, \`lib_sha16=${ledger.base_lib_sha16}\`)`,
    `- **Base Child:** \`${path.relative(ROOT, BASE_CHILD).replace(/\\/g, '/')}\` (\`versionId=${baseChildWf.versionId}\`)`,
    `- **Candidate Main:** \`${path.relative(ROOT, outMain).replace(/\\/g, '/')}\` (\`lib_sha16=${ledger.new_lib_sha16}\`, \`map_sha16_engine=${ledger.new_map_sha16_engine}\`)`,
    `- **Candidate Child:** \`${path.relative(ROOT, outChild).replace(/\\/g, '/')}\` (\`child_changed=true\`)`,
    '',
    `## Core Library + Code Node Ops (${coreOps.length})`,
    ''
  ];
  for (const op of coreOps) {
    lines.push(`### \`${op.id}\` (\`${op.target}${op.lib_index != null ? ` LIB[${op.lib_index}]` : ` ${op.workflow}:${op.node}`}\`)`);
    lines.push('```diff');
    lines.push('- ' + op.find.split('\n').join('\n- '));
    lines.push('+ ' + op.replace.split('\n').join('\n+ '));
    lines.push('```');
    lines.push('');
  }
  lines.push(`## executeWorkflow Parameter Ops (${workflowInputOps.length})`);
  lines.push('');
  for (const op of workflowInputOps) {
    lines.push(`### \`${op.id}\` (\`${op.workflow}:${op.node} workflowInputs.value.${op.field}\`)`);
    lines.push('```diff');
    lines.push('- ' + op.find.split('\n').join('\n- '));
    lines.push('+ ' + op.replace.split('\n').join('\n+ '));
    lines.push('```');
    lines.push('');
  }
  lines.push(`## Changed Nodes (Main: ${mainCodeChanged.length} Code + ${mainEwRes.changed.length} executeWorkflow; Child: ${childCodeChanged.length} Code + ${childEwRes.changed.length} executeWorkflow)`);
  lines.push('');
  for (const nc of [...mainCodeChanged, ...childCodeChanged]) {
    lines.push(`- \`${nc.workflow}:${nc.node}\` (Code \`sha256\` \`${nc.old_sha256.slice(0, 16)}\` -> \`${nc.new_sha256.slice(0, 16)}\`, len \`${nc.old_len}\` -> \`${nc.new_len}\`)`);
  }
  for (const ec of [...mainEwRes.changed, ...childEwRes.changed]) {
    lines.push(`- \`${ec.workflow}:${ec.node}\` (executeWorkflow \`workflowInputs.value\` \`sha256\` \`${ec.base_sha256.slice(0, 16)}\` -> \`${ec.cand_sha256.slice(0, 16)}\`)`);
  }
  fs.writeFileSync(outDiffMd, lines.join('\n') + '\n');
}
writeVerbatimDiffs();

const canonPy = execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), outMain, outChild], { encoding: 'utf8' });
const canonLines = canonPy.trim().split(/\r?\n/);
const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  return m ? { canon_md5: m[1], canon_bytes: Number(m[2]) } : null;
};

const slCandCode = mainEwRes.wf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
const slCandSha256 = sha256(slCandCode);

const manifest = {
  package: 'REVISION 19 (REV19-OBJ18E)',
  base_main: {
    path: 'live_snapshots/wf_main_rev18_readback.json',
    id: baseMainWf.id,
    versionId: baseMainWf.versionId,
    lib_sha16: baseLibSha16,
    canon_md5: parseCanon(execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_MAIN], { encoding: 'utf8' }).trim()).canon_md5
  },
  base_child: {
    path: 'live_snapshots/wf_child_rev14_readback.json',
    id: baseChildWf.id,
    versionId: baseChildWf.versionId,
    canon_md5: parseCanon(execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_CHILD], { encoding: 'utf8' }).trim()).canon_md5
  },
  scope_confirmations_683: {
    reread_cache_key_unified_to_enforcer: ['main:Reread Call openrouter', 'main:Alt Reread Call openrouter', 'child:R2 Alt Reread Call openrouter'],
    main_alt_rounds516_fallback: mainAltEw.map((n) => 'main:' + n)
  },
  ops_count: coreOps.length + workflowInputOps.length,
  ops_breakdown: {
    lib_ops: coreOps.filter((o) => o.target === 'lib').length,
    main_code_ops: coreOps.filter((o) => (o.target === 'node' || o.target === 'stub_upgrade') && o.workflow === 'main').length,
    child_code_ops: coreOps.filter((o) => (o.target === 'node' || o.target === 'stub_upgrade') && o.workflow === 'child').length,
    main_workflow_input_ops: workflowInputOps.filter((o) => o.workflow === 'main').length,
    child_workflow_input_ops: workflowInputOps.filter((o) => o.workflow === 'child').length
  },
  lib_lines_changed: ledger.lib_lines_changed.length,
  lib_indices_changed: ledger.lib_lines_changed.map((x) => x.lib_index),
  map_n_changed: Object.keys(ledger.map_n_changed).length,
  base_lib_sha16: ledger.base_lib_sha16,
  new_lib_sha16: ledger.new_lib_sha16,
  shared_library_sha256: slCandSha256,
  new_map_sha16_engine: ledger.new_map_sha16_engine,
  nodes_changed_total: mainCodeChanged.length + mainEwRes.changed.length + childCodeChanged.length + childEwRes.changed.length,
  nodes_changed_breakdown: {
    main_code_nodes: mainCodeChanged.map((x) => x.node),
    main_execute_workflow_nodes: mainEwRes.changed.map((x) => x.node),
    child_code_nodes: childCodeChanged.map((x) => x.node),
    child_execute_workflow_nodes: childEwRes.changed.map((x) => x.node)
  },
  child_changed: true,
  main_canon_md5: parseCanon(canonLines[0]).canon_md5,
  main_canon_bytes: parseCanon(canonLines[0]).canon_bytes,
  child_canon_md5: parseCanon(canonLines[1]).canon_md5,
  child_canon_bytes: parseCanon(canonLines[1]).canon_bytes,
  main_unpack_ok: vm.report.ok,
  main_code_nodes: vm.report.code_nodes,
  main_stub_nodes: vm.report.stub_nodes,
  child_unpack_ok: vc.report.ok,
  child_code_nodes: vc.report.code_nodes,
  child_stub_nodes: vc.report.stub_nodes,
  files: {
    patch: path.relative(ROOT, patchPath).replace(/\\/g, '/'),
    main: path.relative(ROOT, outMain).replace(/\\/g, '/'),
    child: path.relative(ROOT, outChild).replace(/\\/g, '/'),
    revert: path.relative(ROOT, outRevert).replace(/\\/g, '/'),
    diffs: path.relative(ROOT, outDiffMd).replace(/\\/g, '/'),
    fixture: 'candidate/rev19_obj18e/replay_data/run_44109_obj18e.json'
  }
};
fs.writeFileSync(path.join(OUT_DIR, 'manifest_rev19_obj18e.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
