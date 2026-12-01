#!/usr/bin/env node
'use strict';
// candidate/build_rev14_main.js
// Builds REV14-QWEN-META-DIRECT candidate Main workflow (`candidate/wf_main_rev14_candidate.json`),
// `candidate/patch_rev14.json`, and `candidate/revert_main_rev14.json` on top of
// `live_snapshots/wf_main_rev13_readback.json` (versionId 82dbf49b-34e0-4020-9647-205e66512491).
// ZERO live n8n or Supabase writes.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { repack } = require('../tools/repack_lib');
const { unpack } = require('../tools/unpack_lib');
const C = require('../tools/libcore');

const ROOT = path.resolve(__dirname, '..');
const LIVE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev13_readback.json');
const CHILD_CAND = path.join(ROOT, 'candidate', 'wf_child_rev14_candidate.json');
const PATCH_OUT = path.join(ROOT, 'candidate', 'patch_rev14.json');
const MAIN_OUT = path.join(ROOT, 'candidate', 'wf_main_rev14_candidate.json');
const REVERT_OUT = path.join(ROOT, 'candidate', 'revert_main_rev14.json');

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p, 'utf8'), 'utf8').digest('hex');
}

function countOcc(hay, needle) {
  let c = 0, i = -1;
  while ((i = hay.indexOf(needle, i + 1)) >= 0) c++;
  return c;
}

function mustReplace(str, find, repl, label, expectedCount = 1) {
  const got = countOcc(str, find);
  if (got !== expectedCount) {
    throw new Error(`${label}: expected ${expectedCount} occurrence(s) of ${JSON.stringify(find.slice(0, 80))}, got ${got}`);
  }
  return str.split(find).join(repl);
}

function assertNoAdjacentBracesInExpr(wf, label) {
  const bad = [];
  const walk = (v, p) => {
    if (typeof v === 'string') {
      if (v.startsWith('={{') && v.endsWith('}}')) {
        const inner = v.slice(3, -2);
        if (inner.includes('}}')) bad.push({ p, sample: inner.slice(Math.max(0, inner.indexOf('}}') - 30), inner.indexOf('}}') + 30) });
      }
    } else if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${p}[${i}]`));
    } else if (v && typeof v === 'object') {
      for (const [k, val] of Object.entries(v)) walk(val, `${p}.${k}`);
    }
  };
  for (const n of wf.nodes || []) walk(n.parameters, n.name);
  if (bad.length) {
    throw new Error(`${label}: found adjacent "}}" inside n8n expression(s): ${JSON.stringify(bad.slice(0, 5))}`);
  }
}

function buildPatchOps(liveMain) {
  const ops = [];
  const libNode = liveMain.nodes.find(n => n.name === 'Shared Library');
  const { lines: libLines } = C.splitLib(libNode.parameters.jsCode);

  const addLibOp = (id, lib_index, find, replace) => {
    if (!libLines[lib_index] || countOcc(libLines[lib_index], find) !== 1) {
      throw new Error(`${id}: LIB[${lib_index}] missing expected single occurrence of ${find.slice(0, 80)}`);
    }
    ops.push({ id, target: 'lib', lib_index, find, replace, count: 1 });
  };
  const addMapEditOp = (id, key, p_index, find, replace) => {
    ops.push({ id, target: 'map_edit', key, p_index, find, replace, count: 1 });
  };
  const addNodeOp = (id, node, find, replace, count = 1) => {
    const nObj = liveMain.nodes.find(x => x.name === node);
    if (!nObj || !nObj.parameters || typeof nObj.parameters.jsCode !== 'string') {
      throw new Error(`${id}: node "${node}" missing jsCode`);
    }
    const target = C.isStub(nObj.parameters.jsCode) ? 'stub_upgrade' : 'node';
    ops.push({ id, target, node, find, replace, count });
  };

  // 1. Shared Library edits (CURE_FAMS + Panel Tokens cache_read fallback for top-level usage.cached_tokens + Cure node list)
  addLibOp(
    'rev14_lib796_cure_fams_qwen_meta',
    796,
    "const CURE_FAMS=['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic'];",
    "const CURE_FAMS=['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic','qwen','meta'];"
  );
  addLibOp(
    'rev14_lib3866_panel_tokens_cached_tokens',
    3866,
    "add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0;",
    "add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens!=null?u.prompt_tokens_details.cached_tokens:(u.cached_tokens!=null?u.cached_tokens:u.prompt_cache_hit_tokens)))||0;"
  );
  addLibOp(
    'rev14_lib3867_panel_tokens_add_qwen_meta',
    3867,
    "['deepseek','openai','gemini','grok','mimo','openrouter','anthropic'].map(f=>'Panel Cure Call '+k+' '+f)",
    "['deepseek','openai','gemini','grok','mimo','openrouter','anthropic','qwen','meta'].map(f=>'Panel Cure Call '+k+' '+f)"
  );
  addLibOp(
    'rev14_lib3869_panel_cure_tokens_cached_tokens',
    3869,
    "add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||u.prompt_cache_hit_tokens)||0;",
    "add.r+=Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens!=null?u.prompt_tokens_details.cached_tokens:(u.cached_tokens!=null?u.cached_tokens:u.prompt_cache_hit_tokens)))||0;"
  );
  addLibOp(
    'rev14_lib3877_cu_top_level_cached_tokens',
    3877,
    "e.cr=__N(d.cached_tokens);",
    "e.cr=__N(d.cached_tokens!=null?d.cached_tokens:u.cached_tokens);"
  );

  // Build Save Body __normU fallback for top-level usage.cached_tokens
  addNodeOp(
    'rev14_build_save_body_normu_cached_tokens',
    'Build Save Body',
    "cache_read_input_tokens:Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens)||0)||0",
    "cache_read_input_tokens:Number((u.prompt_tokens_details&&u.prompt_tokens_details.cached_tokens!=null?u.prompt_tokens_details.cached_tokens:u.cached_tokens)||0)||0"
  );

  // 2. MAP['Cure Build'] bugfix: resolve CURE_FAMS index from B.fam instead of panel __JIDX2 index
  addMapEditOp(
    'rev14_map_cure_build_fam_index',
    'Cure Build',
    331,
    'const items=(E.debate_rule_violations||[]);const fam=CURE_FAMS[B.jidx];',
    'const items=(E.debate_rule_violations||[]);const fam=B.fam||CURE_FAMS[B.jidx];const __cjidx=CURE_FAMS.indexOf(fam)>=0?CURE_FAMS.indexOf(fam):B.jidx;'
  );
  addMapEditOp(
    'rev14_map_cure_build_jidx_field',
    'Cure Build',
    334,
    'jidx:B.jidx',
    'jidx:__cjidx'
  );

  // 3. Init Seats / Resolve Seats / Accept Build / Lazy Accept Checks / Alt Seated
  addNodeOp('rev14_init_seats_eng_qwen4max', 'Init Seats', "qwen4max:{fam:'openrouter',mc:'qwen4max'}", "qwen4max:{fam:'qwen',mc:'qwen4max'}");
  addNodeOp('rev14_init_seats_eng_spark', 'Init Seats', "spark:{fam:'openrouter',mc:'spark'}", "spark:{fam:'meta',mc:'spark'}");
  addNodeOp('rev14_init_seats_dbfam', 'Init Seats', "(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter'", "(p==='openai'||p==='anthropic'||p==='deepseek'||p==='qwen'||p==='meta')?p:'openrouter'");
  addNodeOp('rev14_init_seats_alt_order', 'Init Seats', "['openai','gemini','grok','mimo','openrouter','anthropic'].includes(JFAM_I[s])", "(Boolean(JFAM_I[s])&&JFAM_I[s]!=='deepseek')");
  addNodeOp('rev14_resolve_seats_dbfam', 'Resolve Seats', "(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter'", "(p==='openai'||p==='anthropic'||p==='deepseek'||p==='qwen'||p==='meta')?p:'openrouter'");
  addNodeOp('rev14_accept_build_fam', 'Accept Build', "(__p==='openai'||__p==='anthropic'||__p==='deepseek')?__p:'openrouter'", "(__p==='openai'||__p==='anthropic'||__p==='deepseek'||__p==='qwen'||__p==='meta')?__p:'openrouter'");
  for (const laName of ['Lazy Accept SJ Check', 'Lazy Accept Reserve Check', 'Lazy Accept Early Alt Check']) {
    addNodeOp(`rev14_${laName.toLowerCase().replace(/\s+/g, '_')}_fam`, laName, "(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter'", "(p==='openai'||p==='anthropic'||p==='deepseek'||p==='qwen'||p==='meta')?p:'openrouter'");
  }
  addNodeOp(
    'rev14_alt_seated_preserve_fam',
    'Alt Seated',
    "const judges=AB.map(a=>({seat:a.seat,fam:'openrouter',api_model:a.api_model,body:a.body}));",
    "const judges=AB.map(a=>({seat:a.seat,fam:a.fam||'openrouter',api_model:a.api_model,body:a.body}));"
  );

  // 4. All 8 Debater Build nodes (D1..D4, C1..C4)
  for (const r of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
    addNodeOp(
      `rev14_${r.toLowerCase()}_build_fams`,
      `${r} Build`,
      "const FAMS=['anthropic','openai','gemini','grok','mimo','openrouter','deepseek'];",
      "const FAMS=['anthropic','openai','gemini','grok','mimo','openrouter','deepseek','qwen','meta'];"
    );
  }

  // 5. Panel / Reserve / Synthesis / Diagnostic / Verdict Build + Panel Judges Prep
  addNodeOp(
    'rev14_panel_build_jidx',
    'Panel Build',
    'const JIDX={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};const JIDX0=JIDX;',
    'const JIDX={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6,qwen:7,meta:8};const JIDX0=JIDX;'
  );
  addNodeOp(
    'rev14_reserve_build_jidx0',
    'Reserve Build',
    'const JIDX0={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};',
    'const JIDX0={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6,qwen:7,meta:8};'
  );
  addNodeOp(
    'rev14_panel_judges_prep_pall',
    'Panel Judges Prep',
    'const PALL=["deepseek","openai","gemini","grok","mimo","openrouter","anthropic"];',
    'const PALL=["deepseek","openai","gemini","grok","mimo","openrouter","anthropic","qwen","meta"];'
  );
  for (const nm of ['Build Independent Verdict', 'Build Diagnostic Prompt']) {
    const tag = nm.toLowerCase().replace(/\s+/g, '_');
    addNodeOp(`rev14_${tag}_dbfam2`, nm, "(p==='openai'||p==='anthropic'||p==='deepseek')?p:'openrouter'", "(p==='openai'||p==='anthropic'||p==='deepseek'||p==='qwen'||p==='meta')?p:'openrouter'");
    addNodeOp(`rev14_${tag}_jidx2`, nm, 'const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};', 'const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6,qwen:7,meta:8};');
  }
  addNodeOp(
    'rev14_build_synthesis_fam2',
    'Build Synthesis',
    "const __fam2=__pSyn==='openrouter'?'openrouter':'deepseek';",
    "const __fam2=__pSyn==='google'?'gemini':(__pSyn==='xai'||__pSyn==='x-ai')?'grok':__pSyn==='xiaomi'?'mimo':(__pSyn==='openai'||__pSyn==='anthropic'||__pSyn==='deepseek'||__pSyn==='qwen'||__pSyn==='meta')?__pSyn:'openrouter';"
  );
  addNodeOp(
    'rev14_build_synthesis_jidx2',
    'Build Synthesis',
    'const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6};',
    'const __JIDX2={deepseek:0,openai:1,gemini:2,grok:3,mimo:4,openrouter:5,anthropic:6,qwen:7,meta:8};'
  );

  // 6. Question Round Code nodes
  for (const qr of ['QR Final', 'QR Follow Final']) {
    const tag = qr.toLowerCase().replace(/\s+/g, '_');
    addNodeOp(
      `rev14_${tag}_rgr`,
      qr,
      ":/^anthropic\\//.test(m)?{route:'anthropic',model:aid(m)}:{route:'openrouter',model:m};",
      ":/^anthropic\\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};"
    );
    addNodeOp(
      `rev14_${tag}_live`,
      qr,
      "['openai','gemini','grok','mimo','deepseek'].includes(x.fam)",
      "['openai','gemini','grok','mimo','deepseek','qwen','meta'].includes(x.fam)"
    );
  }
  for (const qr of ['QR Merge', 'QR Follow Build']) {
    const tag = qr.toLowerCase().replace(/\s+/g, '_');
    addNodeOp(
      `rev14_${tag}_rgr`,
      qr,
      ":/^anthropic\\//.test(m)?{route:'anthropic',model:aid(m)}:{route:'openrouter',model:m};",
      ":/^anthropic\\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};"
    );
    addNodeOp(
      `rev14_${tag}_live_direct_plus_qwen_meta`,
      qr,
      ":x.fam==='openrouter'?{route:'openrouter',model:x.model}:{route:'skip',why:'the '+side+' seat is of family '+x.fam+', which the question round does not route'};",
      ":x.fam==='openrouter'?{route:'openrouter',model:x.model}:(['openai','gemini','grok','mimo','deepseek','qwen','meta'].includes(x.fam)?{route:x.fam,model:x.model}:{route:'skip',why:'the '+side+' seat is of family '+x.fam+', which the question round does not route'});"
    );
  }
  for (const qrc of ['QR Answer C Build', 'QR Follow C Build']) {
    const tag = qrc.toLowerCase().replace(/\s+/g, '_');
    addNodeOp(
      `rev14_${tag}_batch`,
      qrc,
      "['openai','gemini','grok','mimo','deepseek'].includes(__DB[0].route)",
      "['openai','gemini','grok','mimo','deepseek','qwen','meta'].includes(__DB[0].route)"
    );
  }

  return { ops };
}

function applyStructuralRev14(wf) {
  const byName = new Map(wf.nodes.map(n => [n.name, n]));

  // 1. 8 primary debater Route switches (7 -> 9 outputs, 7 -> Call direct (qwen), 8 -> Call direct (meta))
  for (const stage of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
    const swName = `${stage} Route`;
    const sw = byName.get(swName);
    if (!sw || sw.parameters.numberOutputs !== 7) throw new Error(`Unexpected switch ${swName}`);
    sw.parameters.numberOutputs = 9;
    const arr = wf.connections[swName] && wf.connections[swName].main;
    if (!Array.isArray(arr) || arr.length !== 7) throw new Error(`Unexpected connections on ${swName}`);
    arr.push([{ node: `${stage} Call direct`, type: 'main', index: 0 }]);
    arr.push([{ node: `${stage} Call direct`, type: 'main', index: 0 }]);
  }

  // 2. 9 B/G debater Route switches (8 -> 10 outputs, 7 -> Call direct, 8 -> Call direct, 9 -> Extract, ': 7' -> ': 9')
  for (const stage of ['C1B', 'D2B', 'C2B', 'D3B', 'C3B', 'D4B', 'C4B', 'C3G', 'C4G']) {
    const swName = `${stage} Route`;
    const sw = byName.get(swName);
    if (!sw || sw.parameters.numberOutputs !== 8) throw new Error(`Unexpected switch ${swName}`);
    sw.parameters.numberOutputs = 10;
    sw.parameters.output = mustReplace(
      sw.parameters.output,
      '={{ $json.resend ? $json.call.fam_idx : 7 }}',
      '={{ $json.resend ? $json.call.fam_idx : 9 }}',
      swName + ':output'
    );
    const arr = wf.connections[swName] && wf.connections[swName].main;
    if (!Array.isArray(arr) || arr.length !== 8 || !arr[7] || !arr[7][0] || arr[7][0].node !== `${stage} Extract`) {
      throw new Error(`Unexpected connections on ${swName}`);
    }
    arr.splice(7, 0,
      [{ node: `${stage} Call direct`, type: 'main', index: 0 }],
      [{ node: `${stage} Call direct`, type: 'main', index: 0 }]
    );
  }

  // 3. 3 Panel Judge switches (7 -> 9 outputs + shift Provider Removed Stop 7 -> 9)
  for (const k of [1, 2, 3]) {
    const swName = `Panel Judge ${k} Route`;
    const sw = byName.get(swName);
    if (!sw || sw.parameters.numberOutputs !== 7 || sw.parameters.fallbackOutput !== 'extra') {
      throw new Error(`Unexpected switch ${swName}`);
    }
    sw.parameters.numberOutputs = 9;
    const arr = wf.connections[swName] && wf.connections[swName].main;
    if (!Array.isArray(arr) || arr.length !== 8 || !arr[7] || !arr[7][0] || arr[7][0].node !== 'Provider Removed Stop') {
      throw new Error(`Unexpected connections on ${swName}`);
    }
    arr.splice(7, 0,
      [{ node: `Panel Judge ${k} openrouter`, type: 'main', index: 0 }],
      [{ node: `Panel Judge ${k} openrouter`, type: 'main', index: 0 }]
    );
  }

  // 4. Reserve + Synthesis + Diagnostic + Verdict Judge Route switches (7 -> 9 + shift Provider Removed Stop 7 -> 9)
  for (const [swName, targetNode] of [
    ['Reserve Route', 'Panel Reserve direct'],
    ['Synthesis Judge Route', 'Synthesis Call direct'],
    ['Diagnostic Judge Route', 'Diagnostic Call direct'],
    ['Verdict Judge Route', 'Verdict Call direct'],
  ]) {
    const sw = byName.get(swName);
    if (!sw || sw.parameters.numberOutputs !== 7 || sw.parameters.fallbackOutput !== 'extra') {
      throw new Error(`Unexpected switch ${swName}`);
    }
    sw.parameters.numberOutputs = 9;
    const arr = wf.connections[swName] && wf.connections[swName].main;
    if (!Array.isArray(arr) || arr.length !== 8 || !arr[7] || !arr[7][0] || arr[7][0].node !== 'Provider Removed Stop') {
      throw new Error(`Unexpected connections on ${swName}`);
    }
    arr.splice(7, 0,
      [{ node: targetNode, type: 'main', index: 0 }],
      [{ node: targetNode, type: 'main', index: 0 }]
    );
  }

  // 5. 4 Question Round Route switches
  for (const swName of ['QR Answer D Route', 'QR Answer C Route', 'QR Follow D Route', 'QR Follow C Route']) {
    const sw = byName.get(swName);
    if (!sw || typeof sw.parameters.output !== 'string') throw new Error(`Missing switch ${swName}`);
    sw.parameters.output = mustReplace(
      sw.parameters.output,
      "['openai','gemini','grok','mimo','deepseek'].includes($json.route)",
      "['openai','gemini','grok','mimo','deepseek','qwen','meta'].includes($json.route)",
      swName
    );
  }

  // 6. All Main executeWorkflow inline mappers (26 Direct + 10 Cure/FUM)
  const MIMO_TAIL = "if(/^(?:xiaomi\\/)?mimo-/.test(m))return 'mimo';return 'openrouter';";
  const NEW_TAIL = "if(/^(?:xiaomi\\/)?mimo-/.test(m))return 'mimo';if(/^(?:qwen\\/)?qwen4-max$/i.test(m))return 'qwen';if(/^(?:meta\\/)?muse-spark-/i.test(m))return 'meta';return 'openrouter';";
  const CURE_ARR_OLD = "['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic']";
  const CURE_ARR_NEW = "['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic','qwen','meta']";

  const directExecPatched = [];
  const cureExecPatched = [];
  for (const n of wf.nodes) {
    if (n.type !== 'n8n-nodes-base.executeWorkflow') continue;
    const val = n.parameters && n.parameters.workflowInputs && n.parameters.workflowInputs.value;
    if (!val) continue;
    if (typeof val.fam === 'string' && val.fam.includes('mimo-')) {
      val.fam = mustReplace(val.fam, MIMO_TAIL, NEW_TAIL, `Main:${n.name}:fam`);
      directExecPatched.push(n.name);
    } else if (typeof val.route === 'string' && val.route.includes('mimo-')) {
      val.route = mustReplace(val.route, MIMO_TAIL, NEW_TAIL, `Main:${n.name}:route_fam`);
      val.route = mustReplace(val.route, CURE_ARR_OLD, CURE_ARR_NEW, `Main:${n.name}:route_arr`);
      cureExecPatched.push(n.name);
    }
  }
  if (directExecPatched.length !== 26 || cureExecPatched.length !== 10) {
    throw new Error(`Main executeWorkflow count mismatch: direct=${directExecPatched.length} [${directExecPatched}], cure=${cureExecPatched.length} [${cureExecPatched}]`);
  }

  assertNoAdjacentBracesInExpr(wf, 'wf_main_rev14_candidate');
  return { directExecPatched, cureExecPatched };
}

function main() {
  const liveRaw = fs.readFileSync(LIVE_MAIN, 'utf8');
  const liveMain = JSON.parse(liveRaw);
  const { ops } = buildPatchOps(liveMain);

  const patchDoc = {
    package: 'REV14-QWEN-META-DIRECT',
    note: 'Add qwen (Alibaba Model Studio TokenPlan qwen4-max) and meta (Meta AI muse-spark-1.3) as native direct providers + top-level usage.cached_tokens handling + MAP[Cure Build] index bugfix',
    expect_base_versionId: liveMain.versionId,
    ops
  };
  fs.writeFileSync(PATCH_OUT, JSON.stringify(patchDoc, null, 2).replace(/\r\n/g, '\n') + '\n', 'utf8');

  // Phase 1: repack Shared Library + patched Code nodes -> MAIN_OUT
  const ledger = repack(LIVE_MAIN, PATCH_OUT, MAIN_OUT, CHILD_CAND, null);
  console.log('repack ledger:', JSON.stringify({
    lib_lines_changed: ledger.lib_lines_changed.length,
    nodes_changed: ledger.nodes_changed.length,
    map_edits: ledger.map_edits.length,
    map_sources_changed: ledger.map_sources_changed.length,
    new_computed_dollar: ledger.nodes_changed.some(x => x.new_computed_dollar > 0) || ledger.map_sources_changed.some(x => x.new_computed_dollar > 0)
  }));
  if (ledger.nodes_changed.some(x => x.new_computed_dollar > 0) || ledger.map_sources_changed.some(x => x.new_computed_dollar > 0)) {
    throw new Error('New computed $() detected during repack!');
  }

  // Phase 2: apply structural switch + executeWorkflow edits -> MAIN_OUT
  const candWf = JSON.parse(fs.readFileSync(MAIN_OUT, 'utf8'));
  const structSummary = applyStructuralRev14(candWf);
  const candStr = JSON.stringify(candWf, null, 2).replace(/\r\n/g, '\n').replace(/\u2014/g, '\\u2014');
  if (/\u2014/.test(candStr) || /\r/.test(candStr)) throw new Error('Hygiene violation in final main JSON');
  fs.writeFileSync(MAIN_OUT, candStr + '\n', 'utf8');

  // Phase 3: verify unpack V1..V5 on BOTH final MAIN_OUT and CHILD_CAND
  const unMain = unpack(MAIN_OUT, null);
  if (!unMain.report.ok) {
    throw new Error('Main unpack verification FAILED: ' + JSON.stringify(unMain.report.failures));
  }
  const unChild = unpack(CHILD_CAND, null, { libFrom: MAIN_OUT });
  if (!unChild.report.ok) {
    throw new Error('Child unpack verification FAILED: ' + JSON.stringify(unChild.report.failures));
  }

  // Phase 4: write revert_main_rev14.json
  const liveNodeNames = new Set(liveMain.nodes.map(n => n.name));
  const candNodeNames = new Set(candWf.nodes.map(n => n.name));
  const addedNodes = [...candNodeNames].filter(n => !liveNodeNames.has(n));
  const modifiedNodes = candWf.nodes
    .filter(n => liveNodeNames.has(n.name))
    .filter(n => JSON.stringify(n) !== JSON.stringify(liveMain.nodes.find(x => x.name === n.name)))
    .map(n => n.name);

  const revertDoc = {
    package: 'REV14-QWEN-META-DIRECT',
    workflow: liveMain.id,
    name: liveMain.name,
    versionId: liveMain.versionId,
    base_file: 'live_snapshots/wf_main_rev13_readback.json',
    base_file_sha256: sha256File(LIVE_MAIN),
    cand_file: 'candidate/wf_main_rev14_candidate.json',
    cand_file_sha256: sha256File(MAIN_OUT),
    added_nodes: addedNodes,
    modified_nodes: modifiedNodes,
    lib_lines_changed: ledger.lib_lines_changed,
    map_edits: ledger.map_edits,
    repack_nodes_changed: ledger.nodes_changed.map(x => x.node),
    structural_summary: structSummary,
    base_snapshot_nodes: modifiedNodes.map(nm => liveMain.nodes.find(x => x.name === nm)),
    base_snapshot_connections: liveMain.connections,
    note: 'Apply base_snapshot to live Main moMxiV4Irg1uRBZN or restore from live_snapshots/wf_main_rev13_readback.json'
  };
  const revStr = JSON.stringify(revertDoc, null, 2).replace(/\r\n/g, '\n').replace(/\u2014/g, '\\u2014');
  fs.writeFileSync(REVERT_OUT, revStr + '\n', 'utf8');

  console.log('SUCCESS build_rev14_main.js:', {
    main_nodes: candWf.nodes.length,
    added_nodes: addedNodes.length,
    modified_nodes: modifiedNodes.length,
    direct_exec_patched: structSummary.directExecPatched.length,
    cure_exec_patched: structSummary.cureExecPatched.length,
    unpack_main_ok: unMain.report.ok,
    unpack_child_ok: unChild.report.ok,
    lib_sha16: unMain.report.lib_sha16
  });
}

main();
