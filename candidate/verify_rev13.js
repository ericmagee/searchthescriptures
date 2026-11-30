#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const C = require('../tools/libcore');
const { unpack } = require('../tools/unpack_lib');

const ROOT = path.resolve(__dirname, '..');
const CAND = path.join(ROOT, 'candidate');
const LIVE = path.join(ROOT, 'live_snapshots');
const INPUTS = path.join(ROOT, 'inputs');
const TOOLS = path.join(ROOT, 'tools');

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
  } else {
    failed++;
    const msg = `FAIL [${name}]${detail ? ': ' + detail : ''}`;
    failures.push(msg);
    console.error(msg);
  }
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function makeDollarMock(nodeMap, opts = {}) {
  const fn = function $(name) {
    if (name in nodeMap) {
      const val = nodeMap[name];
      if (val && typeof val === 'object' && typeof val.isExecuted === 'boolean') return val;
      const arr = Array.isArray(val) ? val : [val];
      return {
        isExecuted: arr.length > 0,
        first: () => {
          if (!arr.length) throw new Error(`Node "${name}" has no first item`);
          return { json: arr[0] };
        },
        all: () => arr.map(j => ({ json: j })),
        itemMatching: (idx) => ({ json: arr[idx] !== undefined ? arr[idx] : arr[0] }),
        params: val && val.params ? val.params : {}
      };
    }
    throw new Error(`Mock $(): unmocked node "${name}"`);
  };
  return fn;
}

function evalCodeNode(jsCode, { $inputItems = [], nodes = {}, execution = null } = {}) {
  const $ = makeDollarMock(nodes);
  const $execution = execution || {
    id: 'exec-test-9999',
    customData: { set: () => {}, get: () => undefined }
  };
  const $input = {
    all: () => $inputItems.map(j => ({ json: j })),
    first: () => ({ json: $inputItems[0] })
  };
  const wrapper = `(async function($, $input, $execution, $json) {\n${jsCode}\n})`;
  const fn = vm.runInThisContext(wrapper);
  return fn($, $input, $execution, $inputItems[0] || {});
}

// Compile any n8n expression '={{ ... }}' by stubbing n8n globals
function checkN8nExprCompile(expr, label) {
  if (typeof expr !== 'string' || !expr.startsWith('={{')) return null;
  if (!expr.endsWith('}}')) return `${label}: starts with ={{ but does not end with }}`;
  const inner = expr.slice(3, -2);
  if (inner.includes('}}')) return `${label}: adjacent "}}" inside expression`;
  try {
    new Function('$json', '$', '$execution', '$input', 'return (' + inner + ');');
    return null;
  } catch (e) {
    return `${label}: syntax error: ${e.message} | expr=${inner.slice(0, 140)}`;
  }
}

function scanObjectExprs(obj, prefix, cb) {
  if (typeof obj === 'string') {
    if (obj.startsWith('={{')) cb(obj, prefix);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => scanObjectExprs(v, `${prefix}[${i}]`, cb));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      scanObjectExprs(v, `${prefix}.${k}`, cb);
    }
  }
}

async function runStaticChecks() {
  console.log('=== 1. STATIC, HYGIENE, AST, UNPACK, REVERT & SQL CHECKS ===');

  const requiredFiles = [
    'build_rev13_children.js',
    'build_rev13_main.js',
    'sql_rev13_db_updates.sql',
    'verify_rev13.js',
    'patch_rev13.json',
    'wf_direct_llm_call_rev13.json',
    'wf_ppj_rev13_candidate.json',
    'wf_cure_rev13_candidate.json',
    'wf_early_alt_rev13_candidate.json',
    'wf_child_rev13_candidate.json',
    'wf_main_rev13_candidate.json',
    'revert_ppj_rev13.json',
    'revert_cure_rev13.json',
    'revert_early_alt_rev13.json',
    'revert_child_rev13.json',
    'revert_main_rev13.json'
  ];
  for (const fn of requiredFiles) {
    check(`exists:${fn}`, fs.existsSync(path.join(CAND, fn)));
  }

  // Hygiene check: NO raw \u2014 or \r in any candidate JS/SQL/JSON file
  for (const fn of requiredFiles) {
    const raw = fs.readFileSync(path.join(CAND, fn), 'utf8');
    check(`hygiene_no_raw_emdash:${fn}`, !/\u2014/.test(raw), 'raw U+2014 em dash found');
    check(`hygiene_no_cr:${fn}`, !/\r/.test(raw), 'CR character found');
  }

  // Revert SHA-256 checks
  const revertFiles = [
    'revert_ppj_rev13.json',
    'revert_cure_rev13.json',
    'revert_early_alt_rev13.json',
    'revert_child_rev13.json',
    'revert_main_rev13.json'
  ];
  for (const rf of revertFiles) {
    const r = readJson(path.join(CAND, rf));
    const baseSha = sha256File(path.join(ROOT, r.base_file));
    const candSha = sha256File(path.join(ROOT, r.cand_file));
    check(`revert_base_sha:${rf}`, r.base_file_sha256 === baseSha, `${r.base_file_sha256} vs ${baseSha}`);
    check(`revert_cand_sha:${rf}`, r.cand_file_sha256 === candSha, `${r.cand_file_sha256} vs ${candSha}`);
  }

  // Unpack V1..V5 on Main & Child 1
  const mainPath = path.join(CAND, 'wf_main_rev13_candidate.json');
  const childPath = path.join(CAND, 'wf_child_rev13_candidate.json');
  const unMain = unpack(mainPath, null);
  check('unpack_main_V1..V5', unMain.report.ok, JSON.stringify(unMain.report.failures));
  check('unpack_main_map_entries_82', Object.keys(unMain.report.map_entries || {}).length >= 80);

  const unChild = unpack(childPath, null, { libFrom: mainPath });
  check('unpack_child_V1..V5', unChild.report.ok, JSON.stringify(unChild.report.failures));

  // Manual pointer + Shared Library header SHA check
  const pyOut = execFileSync(
    'python',
    [
      path.join(TOOLS, 'verify_manual_pointers.py'),
      '--opdoc', path.join(INPUTS, 'operational_doc_v148.md'),
      '--manual-dir', path.join(INPUTS, 'manual_all_v341'),
      '--main-wf', mainPath
    ],
    { encoding: 'utf8' }
  );
  const pyRes = JSON.parse(pyOut);
  check('verify_manual_pointers_ok', pyRes.ok === true && pyRes.pointer_findings_count === 0, JSON.stringify(pyRes));
  check('verify_library_integrity_ok', pyRes.library_integrity && pyRes.library_integrity.ok === true);

  // Compile all Code nodes + all n8n expressions across all 6 workflows + check engine_manual 04.0 & Ruling 382/383
  const WF_FILES = [
    'wf_direct_llm_call_rev13.json',
    'wf_ppj_rev13_candidate.json',
    'wf_cure_rev13_candidate.json',
    'wf_early_alt_rev13_candidate.json',
    'wf_child_rev13_candidate.json',
    'wf_main_rev13_candidate.json'
  ];
  const FORBIDDEN_04_PROP_RX = /["']?(?:reasoning|reasoning_effort|thinkingConfig|thinkingBudget|thinking_budget|budget_tokens)["']?\s*:/;
  const WFs = {};
  for (const fn of WF_FILES) {
    const wf = readJson(path.join(CAND, fn));
    WFs[fn] = wf;
    let codeErrs = [];
    let exprErrs = [];
    let forbidden04Hits = [];
    for (const n of wf.nodes || []) {
      if (n.name !== 'Shared Library' && n.parameters && typeof n.parameters.jsCode === 'string') {
        const ce = C.compileCheck(n.parameters.jsCode, n.name);
        if (ce) codeErrs.push(`${n.name}: ${ce}`);
      }
      scanObjectExprs(n.parameters, `${n.name}.parameters`, (expr, where) => {
        const err = checkN8nExprCompile(expr, where);
        if (err) exprErrs.push(err);
        if (FORBIDDEN_04_PROP_RX.test(expr)) forbidden04Hits.push(where);
      });
      if (n.type === 'n8n-nodes-base.httpRequest' && n.parameters && typeof n.parameters.jsonBody === 'string') {
        if (FORBIDDEN_04_PROP_RX.test(n.parameters.jsonBody)) forbidden04Hits.push(`${n.name}.jsonBody`);
      }
    }
    check(`ast_all_code_nodes:${fn}`, codeErrs.length === 0, codeErrs.join('; '));
    check(`ast_all_exprs:${fn}`, exprErrs.length === 0, exprErrs.join('; '));
    check(`no_04_0_reasoning_params:${fn}`, forbidden04Hits.length === 0, forbidden04Hits.join('; '));
  }

  // Check Child 1 Alternate Pass Out registers R2 Lazy Accept Alt Call, matching Main LIB[3860]/LIB[3870]
  const apoCode = WFs['wf_child_rev13_candidate.json'].nodes.find(n => n.name === 'Alternate Pass Out').parameters.jsCode;
  check('child_apo_registers_r2_lazy_accept', apoCode.includes('"R2 Lazy Accept Alt Call":()=>$("R2 Lazy Accept Alt Call")'));
  const libLines = unMain.parts.lines;
  check('main_lib3860_registers_r2_lazy_accept', libLines[3860].includes('"R2 Lazy Accept Alt Call":()=>__A379(\'R2 Lazy Accept Alt Call\')'));
  check('main_lib3870_registers_r2_lazy_accept', libLines[3870].includes('()=>__A379(\'R2 Lazy Accept Alt Call\')'));
  check('main_lib3870_has_enforcer_or_backup', libLines[3870].includes('Enforcer Batch Rest Call openrouter') && libLines[3870].includes('Close Batch Rest Call openrouter'));

  // SQL checks
  const sql = fs.readFileSync(path.join(CAND, 'sql_rev13_db_updates.sql'), 'utf8');
  check('sql_transaction_wrapped', /\bBEGIN\b/i.test(sql) && /\bCOMMIT\b/i.test(sql));
  for (const mdl of [
    'gpt-6.1-sol', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna',
    'gemini-4-hydrogen', 'gemini-4-argon', 'gemini-4-neon', 'gemini-3.8-flash',
    'grok-4.7', 'mimo-v2.6-pro'
  ]) {
    check(`sql_price_present:${mdl}`, sql.includes(`'${mdl}'`));
  }
  check('sql_gemini_38_flash_exact_price', /'gemini-3\.8-flash',\s*0\.75,\s*0\.0375,\s*NULL,\s*NULL,\s*3\.75/.test(sql));
  check('sql_grok_47_exact_price', /'grok-4\.7',\s*2\.00,\s*0\.50,\s*NULL,\s*NULL,\s*6\.00/.test(sql));
  check('sql_mimo_26_pro_exact_price', /'mimo-v2\.6-pro',\s*0\.435,\s*0\.0036,\s*NULL,\s*NULL,\s*0\.87/.test(sql));
  check('sql_record_tokens_text_sig', sql.includes('CREATE OR REPLACE FUNCTION public.record_debate_row_tokens(') && sql.includes('p_run_token text'));
  check('sql_ask494_a2_grants', sql.includes('REVOKE ALL ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;') && sql.includes('TO postgres, service_role, lab_seat'));
  check('sql_deepseek_debate_active', /WHERE\s+seat\s*=\s*'deepseek_debate';/.test(sql) && /api_model\s*=\s*'deepseek-flash'/.test(sql) && /active\s*=\s*false[\s\S]*?WHERE\s+seat\s*=\s*'deepseek';/.test(sql));
  check('sql_opus_admitted_in_sub_and_dash', /odv1_record_panel_substitution[\s\S]*?'opus'/.test(sql) && /dash_judge_lineup[\s\S]*?'opus'/.test(sql));
  check('sql_judge_order_v10_no_sonnet', sql.includes("v_panel text[] := ARRAY['gemini', 'qwen4max', 'hydrogen'];") && sql.includes("v_alt   text[] := ARRAY['sol', 'sol62', 'spark', 'chatgpt', 'argon', 'neon', 'opus', 'luna'];"));

  // Check Rulings 382/383 neutrality: verify no new prompt text introduces side bias
  const patchDoc = readJson(path.join(CAND, 'patch_rev13.json'));
  const addedText = patchDoc.ops.map(o => o.replace).join('\n');
  check('ruling_382_383_no_side_bias_in_patches', !/(?:affirm|affirmative|negative)\s+must\s+win/i.test(addedText));

  // Blocking Defect #1 static completeness ('Panel Reserve direct')
  const mapEntries = unMain.parts.map;
  check('defect1_lib2298_has_reserve_direct', libLines[2298].includes("'Panel Reserve direct'"));
  for (const k of ['Panel Payloads', 'Alternate Payloads', 'R2 Alternate Payloads', 'Send Back Build', 'Alt Send Back Build', 'R2 Alt Send Back Build']) {
    const src = C.rebuild(libLines, mapEntries[k]);
    check(`defect1_map_L_reserve_direct:${k}`, src.includes("\"Panel Reserve direct\":()=>$('Panel Reserve direct')"));
    if (k.includes('Send Back Build')) {
      check(`defect1_map_XN_reserve_direct:${k}`, src.includes("'Panel Reserve direct'") && src.includes('(?:x-ai\\/|grok-)'));
    }
  }
  for (const st of ['Panel Payloads', 'Alternate Payloads', 'Send Back Build', 'Alt Send Back Build']) {
    const js = WFs['wf_main_rev13_candidate.json'].nodes.find(n => n.name === st).parameters.jsCode;
    check(`defect1_main_stub_reserve_direct:${st}`, js.includes('$("Panel Reserve direct");'));
  }
  for (const st of ['R2 Alternate Payloads', 'R2 Alt Send Back Build']) {
    const js = WFs['wf_child_rev13_candidate.json'].nodes.find(n => n.name === st).parameters.jsCode;
    check(`defect1_child_stub_reserve_direct:${st}`, js.includes('$("Panel Reserve direct");'));
  }
  const apcPass = WFs['wf_main_rev13_candidate.json'].nodes.find(n => n.name === 'Alternate Pass Call').parameters.workflowInputs.value.pass;
  check('defect1_apc_pass_h_reserve_direct', apcPass.includes('"Panel Reserve direct":'));
  const apChk = WFs['wf_child_rev13_candidate.json'].nodes.find(n => n.name === 'Alternate Pass Check').parameters.jsCode;
  check('defect1_child_hold_reserve_direct', apChk.includes('"Panel Reserve direct"'));

  // Child 1 A379 HOLD triad completeness + 0 missing $("Node") refs across ALL 6 workflows
  {
    const childWfObj = WFs['wf_child_rev13_candidate.json'];
    const holdMatch = apChk.match(/const HOLD=\[([^\]]+)\];/);
    check('child_hold_array_parsed', !!holdMatch);
    if (holdMatch) {
      const holdList = JSON.parse('[' + holdMatch[1] + ']');
      const gateNodes = childWfObj.nodes.filter(n => /^A379 Gate \d+$/.test(n.name));
      const cNamesSet = new Set(childWfObj.nodes.map(n => n.name));
      const missingSeedNodes = holdList.filter(h => !cNamesSet.has(h));
      const missingGates = holdList.filter(h => !gateNodes.some(g => {
        const lv = (g.parameters && g.parameters.conditions && g.parameters.conditions.conditions && g.parameters.conditions.conditions[0] && g.parameters.conditions.conditions[0].leftValue) || '';
        return lv.includes(`ran["${h}"]`) || lv.includes(`ran['${h}']`);
      }));
      check('child_every_hold_entry_has_seed_node', missingSeedNodes.length === 0, JSON.stringify(missingSeedNodes));
      check('child_every_hold_entry_has_a379_gate', missingGates.length === 0, JSON.stringify(missingGates));
      const gc = childWfObj.connections;
      check('child_a379_slot31_wired_cleanly',
        gc['A379 Gate 30'] && gc['A379 Gate 30'].main[1][0].node === 'A379 Gate 31' &&
        gc['A379 Tick 30'] && gc['A379 Tick 30'].main[0][0].node === 'A379 Gate 31' &&
        gc['A379 Gate 31'] && gc['A379 Gate 31'].main[0][0].node === 'Panel Reserve direct' &&
        gc['A379 Gate 31'].main[1][0].node === 'A379 Gate 32' &&
        gc['Panel Reserve direct'] && gc['Panel Reserve direct'].main[0][0].node === 'A379 Tick 31' &&
        gc['A379 Tick 31'] && gc['A379 Tick 31'].main[0][0].node === 'A379 Gate 32'
      );
    }

    for (const fn of WF_FILES) {
      const wfObj = WFs[fn];
      const names = new Set(wfObj.nodes.map(n => n.name));
      const missingRefs = [];
      for (const n of wfObj.nodes) {
        if (n.name === 'Shared Library') continue;
        const txt = (n.parameters && typeof n.parameters.jsCode === 'string' ? n.parameters.jsCode : '') + '\n' + JSON.stringify(n.parameters || {});
        for (const m of txt.matchAll(/\$\((['"])([^'"\\]+)\1\)/g)) {
          const ref = m[2];
          if (!names.has(ref)) missingRefs.push(`${n.name} -> $("${ref}")`);
        }
      }
      check(`no_missing_node_refs:${fn}`, missingRefs.length === 0, missingRefs.slice(0, 10).join('; '));
    }
  }

  // Blocking Defect #2 static completeness: ZERO prepending qrAdd copies left anywhere across active workflow nodes/connections or MAP
  for (const fn of WF_FILES) {
    const raw = JSON.stringify({ nodes: WFs[fn].nodes, connections: WFs[fn].connections });
    check(`defect2_no_prepend_qrAdd_in_wf:${fn}`, !raw.includes('u.slice(0,k)+TXT'));
  }
  for (const k of Object.keys(mapEntries)) {
    const src = C.rebuild(libLines, mapEntries[k]);
    check(`defect2_no_prepend_qrAdd_in_map:${k}`, !src.includes('u.slice(0,k)+TXT'));
  }

  return { WFs, unMain };
}

async function runPillarTests(WFs, unMain) {
  console.log('=== 2. PILLAR A..D NODE VM UNIT & INTEGRATION TESTS ===');

  const directWf = WFs['wf_direct_llm_call_rev13.json'];
  const ppjWf = WFs['wf_ppj_rev13_candidate.json'];
  const cureWf = WFs['wf_cure_rev13_candidate.json'];
  const earlyWf = WFs['wf_early_alt_rev13_candidate.json'];
  const childWf = WFs['wf_child_rev13_candidate.json'];
  const mainWf = WFs['wf_main_rev13_candidate.json'];

  const directPrepCode = directWf.nodes.find(n => n.name === 'Prepare Direct Request').parameters.jsCode;
  const directNormCode = directWf.nodes.find(n => n.name === 'Normalize Direct Response').parameters.jsCode;

  // --- PILLAR A: Direct LLM Call across all 7 providers + fail-closed negative controls ---
  const sysMsg = { role: 'system', content: 'SYS PROMPT' };
  const userMsg = { role: 'user', content: 'USER PROMPT' };

  // OpenAI: drops temperature, converts max_tokens -> max_completion_tokens, sets 24h & <=64B key, strips 04.0 keys
  {
    const longKey = 'x'.repeat(100);
    const [out] = await evalCodeNode(directPrepCode, {
      $inputItems: [{
        fam: 'openai',
        model: 'openai/gpt-6.2-sol',
        cache_key: longKey,
        stage: 'panel_judge',
        body: {
          model: 'openai/gpt-6.2-sol',
          temperature: 0,
          max_tokens: 16000,
          reasoning_effort: 'high',
          messages: [
            { role: 'system', content: [{ type: 'text', text: 'SYS', cache_control: { type: 'ephemeral' } }] },
            userMsg
          ]
        }
      }]
    });
    const b = out.json.req_body;
    check('pillarA_openai_route_idx_1', out.json.route_idx === 1);
    check('pillarA_openai_no_temp', b.temperature === undefined);
    check('pillarA_openai_max_comp_tokens', b.max_completion_tokens === 16000 && b.max_tokens === undefined);
    check('pillarA_openai_cache_key_len_64', b.prompt_cache_key.length === 64);
    check('pillarA_openai_24h_retention', b.prompt_cache_retention === '24h');
    check('pillarA_openai_strips_direct_prefix', b.model === 'gpt-6.2-sol');
    check('pillarA_openai_strips_04_keys', b.reasoning_effort === undefined);
    check('pillarA_openai_flattens_cache_control', typeof b.messages[0].content === 'string');
  }

  // Anthropic: <=4 cache_control breakpoints, top-level system array, model normalized
  {
    const manyCacheMsgs = [
      { role: 'user', content: [{ type: 'text', text: 'm1', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
      { role: 'assistant', content: 'a1' },
      { role: 'user', content: [{ type: 'text', text: 'm2', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
      { role: 'assistant', content: 'a2' },
      { role: 'user', content: [{ type: 'text', text: 'm3', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
      { role: 'assistant', content: 'a3' },
      { role: 'user', content: [{ type: 'text', text: 'm4', cache_control: { type: 'ephemeral', ttl: '1h' } }] }
    ];
    const [out] = await evalCodeNode(directPrepCode, {
      $inputItems: [{
        fam: 'anthropic',
        model: 'anthropic/claude-opus-5.5',
        stage: 'panel_judge',
        body: {
          model: 'anthropic/claude-opus-5.5',
          max_tokens: 12000,
          system: [
            { type: 'text', text: 'S1', cache_control: { type: 'ephemeral', ttl: '1h' } },
            { type: 'text', text: 'S2', cache_control: { type: 'ephemeral', ttl: '1h' } }
          ],
          messages: manyCacheMsgs
        }
      }]
    });
    const b = out.json.req_body;
    let bp = 0;
    (b.system || []).forEach(x => { if (x.cache_control) bp++; });
    (b.messages || []).forEach(m => { if (Array.isArray(m.content)) m.content.forEach(p => { if (p.cache_control) bp++; }); });
    check('pillarA_anthropic_route_idx_0', out.json.route_idx === 0);
    check('pillarA_anthropic_model_norm', b.model === 'claude-opus-5-5');
    check('pillarA_anthropic_max_4_breakpoints', bp === 4, `got ${bp}`);
  }

  // Gemini: translates OpenAI messages (QR case) AND preserves native contents + normalizes response + usageMetadata
  {
    const [qrGem] = await evalCodeNode(directPrepCode, {
      $inputItems: [{
        fam: 'gemini',
        model: 'google/gemini-4-hydrogen',
        stage: 'qr_answer_d',
        body: { model: 'google/gemini-4-hydrogen', max_tokens: 16000, temperature: 0, messages: [sysMsg, userMsg] }
      }]
    });
    check('pillarA_gemini_route_idx_2', qrGem.json.route_idx === 2);
    check('pillarA_gemini_strips_google_prefix', qrGem.json.model === 'gemini-4-hydrogen');
    check('pillarA_gemini_translates_messages_to_contents',
      Array.isArray(qrGem.json.req_body.contents) &&
      qrGem.json.req_body.systemInstruction.parts[0].text === 'SYS PROMPT' &&
      qrGem.json.req_body.generationConfig.maxOutputTokens === 16000
    );

    const [normGem] = await evalCodeNode(directNormCode, {
      $inputItems: [{
        candidates: [{ content: { parts: [{ thought: true, text: 'internal' }, { text: 'FINAL ANSWER' }] }, finishReason: 'STOP' }],
        usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 200, thoughtsTokenCount: 50, cachedContentTokenCount: 800 }
      }],
      nodes: { 'Prepare Direct Request': [{ fam: 'gemini', model: 'gemini-4-hydrogen' }] }
    });
    check('pillarA_gemini_norm_skips_thought', normGem.json.choices[0].message.content === 'FINAL ANSWER');
    check('pillarA_gemini_norm_preserves_usageMetadata', normGem.json.usageMetadata.cachedContentTokenCount === 800);
  }

  // DeepSeek / Grok / MiMo / OpenRouter positive + negative fail-closed
  {
    const [ds] = await evalCodeNode(directPrepCode, {
      $inputItems: [{ fam: 'deepseek', model: 'deepseek/deepseek-v4.1-flash-1017', body: { max_tokens: 8000, messages: [userMsg] } }]
    });
    check('pillarA_deepseek_flash_map', ds.json.route_idx === 6 && ds.json.model === 'deepseek-flash');

    const [gk] = await evalCodeNode(directPrepCode, {
      $inputItems: [{ fam: 'grok', model: 'x-ai/grok-4.7', body: { max_tokens: 8000, messages: [userMsg] } }]
    });
    check('pillarA_grok_direct', gk.json.route_idx === 3 && gk.json.model === 'grok-4.7');

    const [mm] = await evalCodeNode(directPrepCode, {
      $inputItems: [{ fam: 'mimo', model: 'xiaomi/mimo-v2.6-pro', body: { max_tokens: 8000, messages: [userMsg] } }]
    });
    check('pillarA_mimo_direct', mm.json.route_idx === 4 && mm.json.model === 'mimo-v2.6-pro');

    const [orQwen] = await evalCodeNode(directPrepCode, {
      $inputItems: [{ fam: 'openrouter', model: 'qwen/qwen-4-max', conv_id: 'c1', body: { model: 'qwen/qwen-4-max', max_tokens: 8000, messages: [sysMsg, userMsg] } }]
    });
    check('pillarA_openrouter_qwen_cache_ctrl', orQwen.json.route_idx === 5 && Array.isArray(orQwen.json.req_body.messages[1].content));

    const [orOpenai] = await evalCodeNode(directPrepCode, {
      $inputItems: [{ fam: 'openrouter', model: 'openai/gpt-6.2-sol', conv_id: 'c1', body: { model: 'openai/gpt-6.2-sol', max_tokens: 8000, prompt_cache_retention: '24h', messages: [sysMsg, userMsg] } }]
    });
    check('pillarA_openrouter_excludes_openai_cache_ctrl', typeof orOpenai.json.req_body.messages[1].content === 'string' && orOpenai.json.req_body.prompt_cache_retention === undefined);

    let threwBadFam = false;
    try {
      await evalCodeNode(directPrepCode, { $inputItems: [{ fam: 'bogus_provider', model: 'x', body: { messages: [] } }] });
    } catch (e) { threwBadFam = /FAIL-CLOSED/i.test(e.message); }
    check('pillarA_neg_unknown_fam_fail_closed', threwBadFam);

    const prsNode = mainWf.nodes.find(n => n.name === 'Provider Removed Stop');
    check('pillarA_provider_removed_stop_exists', !!prsNode && /FAIL-CLOSED/.test(prsNode.parameters.jsCode));
  }

  // Child workflows: PPJ, Cure (0..7 + 6 skip), Early Alt checks
  {
    const ppjPrep = ppjWf.nodes.find(n => n.name === 'Prepare PPJ Request').parameters.jsCode;
    const [pAnt] = await evalCodeNode(ppjPrep, {
      $inputItems: [{
        body: {
          ppj_provider: 'anthropic',
          seat: 'opus',
          run_token: 'rt1',
          ppj_slot: 1,
          conv_id: 'c1',
          body: { model: 'anthropic/claude-opus-5.5', max_tokens: 8000, messages: [userMsg] }
        }
      }]
    });
    check('pillarA_ppj_anthropic_route', pAnt.json.route_idx === 6 && pAnt.json.model === 'claude-opus-5-5');

    const curePrep = cureWf.nodes.find(n => n.name === 'Prepare Cure Request').parameters.jsCode;
    const [cSkip] = await evalCodeNode(curePrep, { $inputItems: [{ route: 6, parent_exec: 'e1', item: { cure: { skip: 'no violation', items: [] } } }] });
    const [cAnt] = await evalCodeNode(curePrep, {
      $inputItems: [{
        route: 7,
        parent_exec: 'e1',
        body: { model: 'anthropic/claude-opus-5.5', max_tokens: 8000, messages: [userMsg] },
        item: { seat: 'opus', run_token: 'rt1', cure: { fam: 'anthropic', seat: 'opus' } }
      }]
    });
    check('pillarA_cure_skip_idx_6', cSkip.json.route_idx === 6);
    check('pillarA_cure_anthropic_idx_7', cAnt.json.route_idx === 7 && cAnt.json.model === 'claude-opus-5-5');
    check('pillarA_child1_no_hardcoded_route5', !JSON.stringify(childWf.nodes.find(n => n.name === 'R2 Alternate Cure Call openrouter')).includes(':5,'));
  }

  // --- PILLAR B & PILLAR C DEFAULTS: Init Seats, Resolve Seats, Build Synthesis, Diagnostic, Accept Build ---
  const MODEL_ROWS = [
    { seat: 'opus', family: 'anthropic', provider: 'anthropic', api_model: 'anthropic/claude-opus-5.5', max_tokens: 32000, active: true },
    { seat: 'sol', family: 'openai', provider: 'openai', api_model: 'openai/gpt-6.1-sol', max_tokens: 32000, active: true },
    { seat: 'sol62', family: 'openai', provider: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 32000, active: true },
    { seat: 'spark', family: 'openai', provider: 'openai', api_model: 'openai/gpt-6.1-terra', max_tokens: 32000, active: true },
    { seat: 'chatgpt', family: 'openai', provider: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 32000, active: true },
    { seat: 'luna', family: 'openai', provider: 'openai', api_model: 'openai/gpt-6-luna', max_tokens: 16000, active: true },
    { seat: 'gemini', family: 'gemini', provider: 'google', api_model: 'google/gemini-3.8-flash', max_tokens: 32000, active: true },
    { seat: 'hydrogen', family: 'gemini', provider: 'google', api_model: 'google/gemini-4-hydrogen', max_tokens: 32000, active: true },
    { seat: 'argon', family: 'gemini', provider: 'google', api_model: 'google/gemini-4-argon', max_tokens: 32000, active: true },
    { seat: 'neon', family: 'gemini', provider: 'google', api_model: 'google/gemini-4-neon', max_tokens: 32000, active: true },
    { seat: 'grok', family: 'grok', provider: 'xai', api_model: 'x-ai/grok-4.7', max_tokens: 32000, active: true },
    { seat: 'mimo', family: 'mimo', provider: 'xiaomi', api_model: 'xiaomi/mimo-v2.6-pro', max_tokens: 32000, active: true },
    { seat: 'qwen4max', family: 'qwen', provider: 'openrouter', api_model: 'qwen/qwen-4-max', max_tokens: 32000, active: true },
    { seat: 'glm', family: 'glm', provider: 'openrouter', api_model: 'z-ai/glm-5.3', max_tokens: 32000, active: true },
    { seat: 'deepseek_debate', family: 'deepseek', provider: 'deepseek', api_model: 'deepseek-flash', max_tokens: 64000, active: true }
  ];
  const JUDGE_ORDER_V10 = {
    version: 10,
    panel: ['gemini', 'qwen4max', 'hydrogen'],
    alternate: ['sol', 'sol62', 'spark', 'chatgpt', 'argon', 'neon', 'opus', 'luna'],
    jfl: [
      { id: 1, seat: 'sol', label: 'GPT-6.1' }, { id: 2, seat: 'sol62', label: 'GPT-6.2' },
      { id: 3, seat: 'gemini', label: 'Gemini Flash' }, { id: 4, seat: 'hydrogen', label: 'Hydrogen' },
      { id: 5, seat: 'qwen4max', label: 'Qwen 4 Max' }, { id: 6, seat: 'opus', label: 'Opus 5.5' }
    ]
  };

  {
    const initCode = mainWf.nodes.find(n => n.name === 'Init Seats').parameters.jsCode;
    const resolveCode = mainWf.nodes.find(n => n.name === 'Resolve Seats').parameters.jsCode;
    const acceptBuildCode = mainWf.nodes.find(n => n.name === 'Accept Build').parameters.jsCode;
    const synCode = mainWf.nodes.find(n => n.name === 'Build Synthesis').parameters.jsCode;
    const diagCode = mainWf.nodes.find(n => n.name === 'Build Diagnostic Prompt').parameters.jsCode;

    const slRaw = mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const slMock = { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: slRaw } };
    const dryMock = { isExecuted: false, all: () => [], first: () => ({ json: {} }) };

    const baseTrigger = {
      topic: 'Did Paul preach circumcision in Gal 5?',
      defender: { engine: 'qwen4max', profile: 'oracle' },
      challenger: { engine: 'grok', profile: 'plain' },
      judge_mode: 'both',
      single_judge: 'sol'
    };

    // Accept Build lazy_accept=true (asks 3) vs lazy_accept=false (asks all)
    const acceptLazy = await evalCodeNode(acceptBuildCode, {
      $inputItems: MODEL_ROWS,
      nodes: {
        'Shared Library': slMock,
        'Debate Start': [baseTrigger],
        'Dry Run Config': dryMock,
        'Accept Models': MODEL_ROWS,
        'Judge Order Read': [JUDGE_ORDER_V10]
      }
    });
    const acceptAll = await evalCodeNode(acceptBuildCode, {
      $inputItems: MODEL_ROWS,
      nodes: {
        'Shared Library': slMock,
        'Debate Start': [Object.assign({}, baseTrigger, { lazy_accept: false })],
        'Dry Run Config': dryMock,
        'Accept Models': MODEL_ROWS,
        'Judge Order Read': [JUDGE_ORDER_V10]
      }
    });
    check('pillarC_accept_build_lazy_3_vs_all', acceptLazy.length === 3 && acceptAll.length > 3, `lazy=${acceptLazy.length} all=${acceptAll.length}`);

    const lazyAccPayload = {
      seats: acceptLazy.map(o => ({
        seat: o.json.acc.seat,
        placed: true,
        status: 'ACCEPT',
        lines: {},
        exchange: [{ role: 'user', content: 'POSTURE' }, { role: 'assistant', content: 'ACCEPT: YES' }]
      }))
    };

    const [initOut] = await evalCodeNode(initCode, {
      $inputItems: [{ acc: lazyAccPayload, src: baseTrigger }],
      nodes: {
        'Accept Models': MODEL_ROWS,
        'Judge Order Read': [JUDGE_ORDER_V10]
      }
    });
    const S = initOut.json;
    check('pillarC_default_qr_off', S.question_trial === false && S.qr_enabled === false);
    check('pillarC_default_qr_follow_off', S.qr_follow === false);
    check('pillarC_default_ply_resend_off', S.ply_resend === false);
    check('pillarC_default_cure_trial_resend_off', S.cure_trial_resend === false);
    check('pillarC_default_lazy_accept_on', S.lazy_accept === true);
    check('pillarC_default_reread_off', S.reread_enabled === false);
    check('pillarC_default_e_one_off', S.e_one_enabled === false);
    check('pillarB_opus_in_alt_order_no_sonnet', S.alt_order.includes('opus') && !S.alt_order.includes('sonnet'));

    // Opt-in override test
    const optTrigger = Object.assign({}, baseTrigger, {
      qr_enabled: true, qr_follow: true, ply_resend: true, cure_trial_resend: true,
      lazy_accept: false, reread_enabled: true, e_one_enabled: true
    });
    const [initOpt] = await evalCodeNode(initCode, {
      $inputItems: [{ acc: lazyAccPayload, src: optTrigger }],
      nodes: { 'Accept Models': MODEL_ROWS, 'Judge Order Read': [JUDGE_ORDER_V10] }
    });
    const SO = initOpt.json;
    check('pillarC_opt_in_all_true',
      SO.qr_enabled === true && SO.qr_follow === true && SO.ply_resend === true &&
      SO.cure_trial_resend === true && SO.lazy_accept === false && SO.reread_enabled === true && SO.e_one_enabled === true
    );

    // Resolve Seats
    const [rsOut] = await evalCodeNode(resolveCode, {
      $inputItems: [S],
      nodes: {
        'Init Seats': [S],
        'Fetch Models': MODEL_ROWS,
        'Fetch Drift Guards': [],
        'Fetch Tensions': [],
        'Shared Library': slMock
      }
    });
    const RS = rsOut.json;
    check('pillarB_resolve_synthesis_deepseek_flash', RS.synthesis && RS.synthesis.fam === 'deepseek' && RS.synthesis.api_model === 'deepseek-flash');
    check('pillarB_resolve_alternates_include_direct_and_opus',
      RS.alternates.some(a => a.seat === 'opus' && a.fam === 'anthropic') &&
      RS.alternates.some(a => a.seat === 'sol62' && a.fam === 'openai')
    );

    // Build Synthesis MUST ALWAYS route to deepseek-flash even when single_judge='sol'
    const extStub = [{ labelled: 'ROUND TEXT', usage: { prompt_tokens: 100, completion_tokens: 20 } }];
    const iwgStub = [{ topic: S.topic, fref: '', posline: 'Defender: the record reading.' }];
    const [synOut] = await evalCodeNode(synCode, {
      $inputItems: extStub,
      nodes: {
        'Shared Library': slMock,
        'Resolve Seats': [RS],
        'Init Seats': [S],
        'Init with Guards': iwgStub,
        'Fetch Models': MODEL_ROWS,
        'D1 Extract': extStub, 'C1B Extract': extStub,
        'D2B Extract': extStub, 'C2B Extract': extStub,
        'D3B Extract': extStub, 'C3B Extract': extStub,
        'D4B Extract': extStub, 'C4B Extract': extStub
      }
    });
    check('pillarB_build_synthesis_always_deepseek_direct',
      synOut.json.fam === 'deepseek' &&
      synOut.json.jidx === 0 &&
      synOut.json.judge_model === 'deepseek-flash' &&
      synOut.json.requestBody &&
      synOut.json.requestBody.model === 'deepseek-flash'
    );

    // Build Diagnostic Prompt still uses single_judge='sol' (openai)!
    const cureChkStub = [{
      topic: S.topic,
      verdict_tag: 'HELD-1',
      independent_verdict_raw: 'VERDICT',
      synthesis: 'SYN',
      cr1: 'a', gr1: 'b', cr2: 'c', gr2: 'd', cr3: 'e', dr3: 'f', cr4: 'g', dr4: 'h'
    }];
    const [diagOut] = await evalCodeNode(diagCode, {
      $inputItems: cureChkStub,
      nodes: {
        'Cure Check': cureChkStub,
        'Resolve Seats': [RS],
        'Init Seats': [S],
        'Init with Guards': iwgStub,
        'Fetch Models': MODEL_ROWS,
        'D1 Extract': extStub,
        'D2B Extract': extStub,
        'Synthesis Normalizer': [{ choices: [{ message: { content: 'SYN' } }], usage: { prompt_tokens: 50, completion_tokens: 10 } }]
      }
    });
    const sjRow = MODEL_ROWS.find(m => m.seat === S.single_judge) || {};
    const db2fam = { google: 'gemini', xai: 'grok', xiaomi: 'mimo' };
    const expectedSjFam = db2fam[sjRow.provider] || sjRow.provider || 'openrouter';
    const expectedSjJidx = ['deepseek', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'anthropic'].indexOf(expectedSjFam);
    check('pillarB_diag_respects_single_judge', diagOut.json.fam === expectedSjFam && diagOut.json.jidx === expectedSjJidx && diagOut.json.judge_model === sjRow.api_model, `sj=${S.single_judge} fam=${diagOut.json.fam}/${expectedSjFam} got=${diagOut.json.judge_model} exp=${sjRow.api_model}`);
  }

  // --- PILLAR C: qrAdd suffix preserves prefix byte-for-byte on OpenAI & Gemini ---
  {
    const qrMergeCode = mainWf.nodes.find(n => n.name === 'QR Merge').parameters.jsCode;
    const fnMatch = qrMergeCode.match(/function qrAdd\(body,TXT\)\{[^\n]+\}/) || qrMergeCode.match(/function qrAdd\(body,TXT\)\{[\s\S]+?\n\}/);
    check('pillarC_qrAdd_extracted', !!fnMatch);
    if (fnMatch) {
      const qrAdd = vm.runInThisContext(`(${fnMatch[0]})`);
      const prefix = 'INSTRUCTIONS...\n\nDEBATE TRANSCRIPT\n\n=== ROUND D1 ===\nVerse quote.';
      const oaiIn = { model: 'gpt-6.1-sol', messages: [{ role: 'system', content: 'S' }, { role: 'user', content: prefix }] };
      const oaiOut = qrAdd(oaiIn, '=== QUESTION ROUND ===\nQ1');
      check('pillarC_qrAdd_openai_prefix_byte_identical',
        oaiOut.messages[1].content.startsWith(prefix) && oaiOut.messages[1].content.endsWith('=== QUESTION ROUND ===\nQ1')
      );
      const gemIn = { systemInstruction: { parts: [{ text: 'S' }] }, contents: [{ role: 'user', parts: [{ text: prefix }] }] };
      const gemOut = qrAdd(gemIn, '=== QUESTION ROUND ===\nQ1');
      check('pillarC_qrAdd_gemini_prefix_byte_identical',
        gemOut.contents[0].parts[0].text.startsWith(prefix) && gemOut.contents[0].parts[0].text.endsWith('=== QUESTION ROUND ===\nQ1')
      );
    }
  }

  // --- PILLAR C: Panel Cure Needed? + LIB TRIAL rules skip ---
  {
    const pcnExpr = mainWf.nodes.find(n => n.name === 'Panel Cure Needed?').parameters.conditions.conditions[0].leftValue.slice(3, -2);
    const fnPcn = new Function('$json', '$', 'return (' + pcnExpr + ');');
    const summaryTrialOnly = [{ drv: [{ rule: 'K-R', silent: false }] }];
    const summaryWithLive = [{ drv: [{ rule: 'K-R' }, { rule: 'K-1', silent: false }] }];
    const mFalse = makeDollarMock({ 'Init Seats': [{ cure_trial_resend: false }] });
    const mTrue = makeDollarMock({ 'Init Seats': [{ cure_trial_resend: true }] });
    check('pillarC_panel_cure_skips_trial_only', fnPcn({ summary: summaryTrialOnly }, mFalse) === false);
    check('pillarC_panel_cure_runs_on_live', fnPcn({ summary: summaryWithLive }, mFalse) === true);
    check('pillarC_panel_cure_runs_trial_when_flag_true', fnPcn({ summary: summaryTrialOnly }, mTrue) === true);

    const libLines = unMain.parts.lines;
    const eTest = vm.runInThisContext(`(() => { const enfLive=x=>!!(x&&x.live); ${libLines[517]} return enfSilent; })()`);
    check('pillarC_lib517_trial_skipped_not_silent', eTest({ rule: 'K-R', silent: true, trial_skipped: true }) === false);
    check('pillarC_lib517_true_silent_still_counts', eTest({ rule: 'K-R', silent: true }) === true);
  }

  // --- PILLAR C: Child 1 R2 Lazy Accept Alt Check + Merge + Alternate Pass Out runtime test ---
  {
    const slRaw = mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const r2ChkCode = childWf.nodes.find(n => n.name === 'R2 Lazy Accept Alt Check').parameters.jsCode;
    const r2MrgCode = childWf.nodes.find(n => n.name === 'R2 Lazy Accept Alt Merge').parameters.jsCode;
    const r2ApoCode = childWf.nodes.find(n => n.name === 'Alternate Pass Out').parameters.jsCode;
    const passObj = { lib: slRaw, h: { 'Accept Final': { ran: true, items: [{ acc: { seats: [] } }] } } };
    const altItems = [
      { alt: { seat: 'opus', pool_seat: 'opus', fam: 'anthropic', api_model: 'anthropic/claude-opus-5.5', body: { model: 'anthropic/claude-opus-5.5', max_tokens: 12000, system: [{ type: 'text', text: 'SYS' }], messages: [{ role: 'user', content: 'JUDGE PROMPT' }] } } },
      { alt: { seat: 'argon', pool_seat: 'argon', fam: 'gemini', api_model: 'google/gemini-4-argon', body: { systemInstruction: { parts: [{ text: 'SYS' }] }, contents: [{ role: 'user', parts: [{ text: 'GEM JUDGE PROMPT' }] }] } } }
    ];
    const r2Todo = await evalCodeNode(r2ChkCode, {
      $inputItems: altItems,
      nodes: { 'Alternate Pass In': [{ pass: passObj }] }
    });
    check('pillarC_r2_lazy_accept_asks_2_unaccepted_alts', r2Todo.length === 2 && r2Todo[0].json.needs_accept === true && r2Todo[1].json.seat === 'argon');
    const pacSrc = C.rebuild(unMain.parts.lines, unMain.parts.map['POSTURE Accept Check']);
    const PCHK = new Function(pacSrc + '\nreturn POSTURE;')();
    const accReply = {
      choices: [{
        message: {
          content: PCHK.HEADS.map(h => `${h}\nI affirm and bind myself to this commitment strictly from the record.`).join('\n\n') +
            '\n\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.'
        }
      }]
    };
    const r2Merged = await evalCodeNode(r2MrgCode, {
      $inputItems: [{}],
      nodes: {
        'Alternate Pass In': [{ pass: passObj }],
        'R2 Alternate Build': altItems,
        'R2 Lazy Accept Alt Check': r2Todo.map(x => x.json),
        'R2 Lazy Accept Alt Call': [accReply, accReply]
      }
    });
    check('pillarC_r2_lazy_accept_injects_anthropic_and_gemini_exchange',
      r2Merged.length === 2 &&
      r2Merged[0].json.alt.posture &&
      r2Merged[0].json.alt.body.messages.length === 3 &&
      r2Merged[1].json.alt.body.contents.length === 3
    );
    // Check Alternate Pass Out collects R2 Lazy Accept Alt Call items
    const mockNodesApo = { 'R2 Lazy Accept Alt Call': [{ usage: { input_tokens: 100, output_tokens: 20 } }] };
    for (const nm of ['R2 Alternate Build', 'R2 Alternate Cure Build', 'R2 Alternate Cure Normalize', 'R2 Alternate Call openrouter', 'R2 Alternate Cure Call openrouter', 'R2 Alt Judge Enforcer Call openrouter', 'R2 Alt Judge Enforcer Retry Call openrouter', 'R2 Alt Send Back Call openrouter', 'R2 Alt Gate Call openrouter', 'R2 Alt Late Gate Call openrouter', 'R2 Alt Reread Call openrouter', 'FUM Call R2 Alternate openrouter', 'R2 Alt Judge Enforcer Resend Call openrouter']) {
      mockNodesApo[nm] = { isExecuted: false, all: () => [], first: () => ({ json: {} }) };
    }
    const apoOut = await evalCodeNode(r2ApoCode, { $inputItems: [{ ok: true }], nodes: mockNodesApo });
    check('pillarD_child_apo_carries_r2_lazy_accept_tokens', apoOut[0].json.__a379_nodes['R2 Lazy Accept Alt Call'].ran === true);
  }

  // --- PILLAR C: D3B PLY resend gate ---
  {
    const d3bCode = mainWf.nodes.find(n => n.name === 'D3B Build').parameters.jsCode;
    check('pillarC_d3b_ply_resend_gated', d3bCode.includes('ply_resend===true') && d3bCode.includes('ASK 654 PLY telemetry only (ply_resend=false)'));
    const d4bCode = mainWf.nodes.find(n => n.name === 'D4B Build').parameters.jsCode;
    check('pillarC_d4b_ply_resend_gated', d4bCode.includes('ply_resend===true') && d4bCode.includes('ASK 654 PLY telemetry only (ply_resend=false)'));
  }

  // --- PILLAR C: E-ONE & Reread LIB gates ---
  {
    const libLines = unMain.parts.lines;
    check('pillarC_lib3457_e_one_gated', libLines[3457].includes('e_one_enabled)===true'));
    const rereadSkip = await evalCodeNode(
      libLines[3910] + '\nreturn skip("why", []);',
      { nodes: { 'Init Seats': [{ reread_enabled: false }] } }
    );
    check('pillarC_lib3910_reread_gated_off', rereadSkip[0].json.rr_skip === true && /reread_enabled=false/.test(rereadSkip[0].json.rr_why));
  }

  // --- PILLAR D: Debaters 5m TTL, C2/C3 __mk, D4/C4 no user cache write, __ZH Gemini contents, Enforcer Primer ordering, LIB[3873]/[3880] ---
  {
    for (const r of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
      const code = mainWf.nodes.find(n => n.name === `${r} Build`).parameters.jsCode;
      check(`pillarD_${r}_anthropic_5m_ttl`, code.includes("const __cc={type:'ephemeral'};") && !code.includes("const __cc={type:'ephemeral',ttl:'1h'};"));
      if (r === 'D4' || r === 'C4') {
        check(`pillarD_${r}_mk_second_to_last`, code.includes('const k=c.length-2;'));
      } else {
        check(`pillarD_${r}_mk_last`, code.includes('const k=c.length-1;'));
      }
      if (r === 'C3' || r === 'C4') {
        check(`pillarD_${r}_mk_applied_to_anthropic`, code.includes('messages:__mk(msgs)'));
      }
      if (r === 'D3' || r === 'C3' || r === 'D4' || r === 'C4') {
        // Test __ZH on Gemini native contents!
        const zhMatch = code.match(/const __ZH=\(side,prev,seat,ms\)=>\{[^\n]+\};/);
        check(`pillarD_${r}_zh_matches_all_providers`, !!zhMatch);
        if (zhMatch && r === 'D3') {
          const mockL = {
            'D1 Build': () => ({ first: () => ({ json: { call: { body: { systemInstruction: { parts: [{ text: 'S' }] }, contents: [{ role: 'user', parts: [{ text: 'U1' }] }] } } } }) }),
            'D1B Extract': () => ({ first: () => ({ json: { raw: 'A1' } }) })
          };
          const __ZH = vm.runInNewContext(`(function(__L){ ${zhMatch[0]} return __ZH; })`)(mockL);
          const hist = __ZH('D', 1, { fam: 'gemini' }, [{ role: 'user', content: 'U2' }]);
          check('pillarD_zh_gemini_contents_preserved', hist.length === 3 && hist[0].content === 'U1' && hist[1].content === 'A1' && hist[2].content === 'U2');
        }
      }
    }

    // Enforcer Primer Split -> Rest Prep -> Merge ordering test
    const splitCode = mainWf.nodes.find(n => n.name === 'Enforcer Batch Split').parameters.jsCode;
    const restCode = mainWf.nodes.find(n => n.name === 'Enforcer Batch Rest Prep').parameters.jsCode;
    const mergeCode = mainWf.nodes.find(n => n.name === 'Enforcer Group Batch Call openrouter').parameters.jsCode;
    const roundsStr = 'R'.repeat(100);
    const placeholder = `[THE ROUNDS IN FULL: 100 characters, md5 ${crypto.createHash('md5').update(roundsStr).digest('hex').slice(0, 8)}; the same in every call of this run]\n\n`;
    const batchItems = [0, 1, 2, 3].map(k => ({
      bt: 'E', k,
      body: { model: 'openai/gpt-6-luna', max_tokens: 4000, temperature: 0, messages: [{ role: 'system', content: 'ESYS' }, { role: 'user', content: placeholder + `ITEM_${k}` }] }
    }));
    const commonNodes = {
      'Judge Enforcer Build': [{ rounds516: roundsStr }],
      'Resolve Seats': [{ run_token: 'rt1', enforcer: { fam: 'openai', api_model: 'openai/gpt-6-luna' } }],
      'Init Seats': [{ run_token: 'rt1' }],
      'Enforcer Group Batch Build': batchItems
    };
    const splitOut = await evalCodeNode(splitCode, { $inputItems: batchItems, nodes: commonNodes });
    check('pillarD_primer_split_emits_only_item0_resolved',
      splitOut.length === 1 &&
      splitOut[0].json.idx === 0 &&
      splitOut[0].json.cache_key === 'rt1:enforcer' &&
      splitOut[0].json.body.messages[1].content === roundsStr + 'ITEM_0'
    );
    const restOut = await evalCodeNode(restCode, { $inputItems: [{}], nodes: commonNodes });
    check('pillarD_primer_rest_emits_3_openai_24h',
      restOut.length === 3 &&
      restOut.every(x => x.json.route_idx === 0 && x.json.req_body.prompt_cache_retention === '24h' && x.json.req_body.temperature === undefined && x.json.req_body.model === 'gpt-6-luna')
    );
    const merged = await evalCodeNode(mergeCode, {
      $inputItems: [{}],
      nodes: {
        'Enforcer Batch Primer': [{ choices: [{ message: { content: 'OUT_0' } }] }],
        'Enforcer Batch Rest Direct openai': [1, 2, 3].map(i => ({ choices: [{ message: { content: `OUT_${i}` } }] })),
        'Enforcer Batch Rest Call openrouter': { isExecuted: false, all: () => [], first: () => { throw new Error('not executed'); } }
      }
    });
    check('pillarD_primer_merge_exact_order_0..3',
      merged.length === 4 && merged.map((m, i) => m.json.choices[0].message.content === `OUT_${i}`).every(Boolean)
    );

    // LIB[3873] Gemini Math.max(0, ...) clamp + LIB[3880] Get Early Alternate usageMetadata
    const cuSrc = C.rebuild(unMain.parts.lines, unMain.parts.map['Panel Tokens']);
    check('pillarD_lib3873_clamp_present', cuSrc.includes('e.i=Math.max(0,__N(g.promptTokenCount)-e.cr);'));
    check('pillarD_lib3880_early_alt_gemini', cuSrc.includes("if(n==='Get Early Alternate'){j=(j.reply&&typeof j.reply==='object')?j.reply:{};if(!j.usage&&!j.usageMetadata)return;}"));
  }

  // --- BLOCKING DEFECT #1 & #2 END-TO-END VM TESTS ---
  {
    const libLines = unMain.parts.lines;
    const slRaw = mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const txMarker = 'DEBATE TRANSCRIPT\n\n=== [CR1] DEFENDER R1 ===\nVerse John 1:1 quoted.\n=== [DR1] CHALLENGER R1 ===\nReply.';
    const gemBody = { systemInstruction: { parts: [{ text: 'SYS' }] }, contents: [{ role: 'user', parts: [{ text: txMarker }] }] };
    const oaiBody = { model: 'gpt-6.1-sol', messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: txMarker }] };
    const qaTxt = '=== QUESTION ROUND ===\nQ1: test question.\n=== END QUESTION ROUND ===';

    // 1. Test ALL 9 fixed qrAdd copies with Gemini body.contents + OpenAI body.messages
    const qrMergeNode = { qr_ok: true, qa_text: qaTxt, judges: [{}, {}, {}] };
    const panelBuildMock = {
      debate_id: 1,
      run_token: 'rt-qr-test',
      judges: [
        { seat: 'gemini', api_model: 'google/gemini-3.8-flash', body: JSON.parse(JSON.stringify(gemBody)) },
        { seat: 'qwen4max', api_model: 'qwen/qwen-4-max', body: JSON.parse(JSON.stringify(oaiBody)) },
        { seat: 'hydrogen', api_model: 'google/gemini-4-hydrogen', body: JSON.parse(JSON.stringify(gemBody)) }
      ]
    };
    const commonQrNodes = {
      'Panel Build': [panelBuildMock],
      'QR Merge': [qrMergeNode],
      'Reserve Build': { isExecuted: false, all: () => [], first: () => ({ json: {} }) },
      'Cited Verses': { isExecuted: false, all: () => [], first: () => ({ json: {} }) }
    };

    // (a) Directly test all 7 LIB lines' qrAdd IIFE + Reserve Build L17 IIFE + QR Follow Final qrAdd()
    for (const idx of [620, 1523, 1934, 2297, 3266, 3332, 3493]) {
      const m = libLines[idx].match(/\(function\(body,TXT\)\{[^\n]*?throw new Error\('a judge body holds no user transcript message'\);\}\)/);
      check(`defect2_lib${idx}_iife_present`, !!m);
      if (m) {
        const fn = vm.runInThisContext(m[0]);
        const gOut = fn(gemBody, qaTxt);
        const gTxt = gOut.contents[0].parts[0].text;
        check(`defect2_lib${idx}_gemini_suffix_order`, gTxt.startsWith(txMarker) && gTxt.endsWith(qaTxt) && gTxt.indexOf('DEBATE TRANSCRIPT') < gTxt.indexOf('=== QUESTION ROUND ==='));
        const oOut = fn(oaiBody, qaTxt);
        const oTxt = oOut.messages[1].content;
        check(`defect2_lib${idx}_openai_suffix_order`, oTxt.startsWith(txMarker) && oTxt.endsWith(qaTxt));
      }
    }
    // (b) Reserve Build IIFE & QR Follow Final function
    {
      const rbCode = mainWf.nodes.find(n => n.name === 'Reserve Build').parameters.jsCode;
      const rbm = rbCode.match(/\(function\(body,TXT\)\{[^\n]*?throw new Error\('a judge body holds no user transcript message'\);\}\)/);
      check('defect2_reserve_build_qradd_present', !!rbm);
      if (rbm) {
        const fn = vm.runInThisContext(rbm[0]);
        const gTxt = fn(gemBody, qaTxt).contents[0].parts[0].text;
        check('defect2_reserve_build_gemini_suffix', gTxt.startsWith(txMarker) && gTxt.endsWith(qaTxt));
      }
      const qffCode = mainWf.nodes.find(n => n.name === 'QR Follow Final').parameters.jsCode;
      const qffm = qffCode.match(/function qrAdd\(body,TXT\)\{[^\n]+\}/);
      check('defect2_qr_follow_final_qradd_present', !!qffm);
      if (qffm) {
        const fn = vm.runInThisContext(`(${qffm[0]})`);
        const gTxt = fn(gemBody, qaTxt).contents[0].parts[0].text;
        check('defect2_qr_follow_final_gemini_suffix', gTxt.startsWith(txMarker) && gTxt.endsWith(qaTxt));
      }
    }
    // (c) End-to-end LIB[3493] (__af330) reads Gemini body.contents under qr_enabled=true!
    {
      const afNodes = {
        ...commonQrNodes,
        'Cited Verses': [{ book: 'John', chapter: 1, verse: 1, text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' }]
      };
      const afFn = vm.runInNewContext(
        `(function($){ const cureJText=t=>String(t||''); ${libLines[3493]} return __af330; })`
      )(makeDollarMock(afNodes));
      const afGood = afFn('STEP: "Verse John 1:1 quoted." -- ASSUMES the opening witness of John -- ROWS GIVE John 1:1 "In the beginning"', 'DEFENDER', null);
      const afBadStep = afFn('STEP: "nonexistent quote" -- ASSUMES the opening witness of John -- ROWS GIVE John 1:1 "In the beginning"', 'DEFENDER', null);
      check('defect2_lib3493_af330_reads_gemini_contents_rounds_ok', afGood.ok === true, `got=${afGood.why}`);
      check('defect2_lib3493_af330_rejects_missing_step', afBadStep.why === "the STEP quote is not found in the defender's own rounds", `got=${afBadStep.why}`);
    }

    // 2. End-to-end Panel Payloads VM test when SUB.slot=0 and ONLY Panel Reserve direct executed!
    {
      const ppNodeCode = mainWf.nodes.find(n => n.name === 'Panel Payloads').parameters.jsCode;
      const mkEnv = (slotLabel, mdl) => ({
        choices: [{
          message: {
            content: JSON.stringify({
              verdict_tag: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'PROP-DEPENDENT',
              conceded_links: 0,
              challenger_conceded_links: 0,
              counted_premises_defender: [],
              counted_premises_challenger: [],
              reasoning: `All defense links stand cleanly for ${slotLabel}.`
            })
          },
          finish_reason: 'stop'
        }],
        model: mdl,
        usage: { prompt_tokens: 200, completion_tokens: 50 }
      });
      const emptyUnexec = { isExecuted: false, all: () => [], first: () => ({ json: {} }) };
      const ppRes = await evalCodeNode(ppNodeCode, {
        $inputItems: [{}],
        nodes: {
          'Shared Library': { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: slRaw } },
          'Panel Check': [{ sub: { slot: 0, seat: 'sol', failed_seat: 'gemini', failure_kind: 'error', reason: 'timeout' } }],
          'Panel Build': [panelBuildMock],
          'Reserve Build': [{ run_token: 'rt-qr-test', seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', body: oaiBody }],
          'Init Seats': [{ run_token: 'rt-qr-test', dry: false, test_fail_reserve: false }],
          'Final Output': [{ d1_final: 'D1', c1_final: 'C1', d2_final: 'D2', c2_final: 'C2', d3_final: 'D3', c3_final: 'C3', d4_final: 'D4', c4_final: 'C4' }],
          'Panel Judge 1 openrouter': emptyUnexec,
          'Panel Judge 2 openrouter': [mkEnv('panel_2_qwen', 'qwen/qwen-4-max')],
          'Panel Judge 3 openrouter': [mkEnv('panel_3_hydrogen', 'google/gemini-4-hydrogen')],
          'Panel Reserve openrouter': emptyUnexec,
          'Panel Reserve direct': [mkEnv('reserve_direct_sol', 'gpt-6.1-sol')],
          'QR Merge': [qrMergeNode],
          'Cited Verses': emptyUnexec,
          'Quote Report': emptyUnexec,
          'Regrade Load': emptyUnexec,
          'Regrade Row': emptyUnexec,
          'Build Save Body': emptyUnexec,
          'Assume Check Record': emptyUnexec,
          'L2 Count Plan': emptyUnexec
        }
      });
      check('defect1_panel_payloads_reserve_direct_succeeds',
        Array.isArray(ppRes) &&
        ppRes.length === 1 &&
        Array.isArray(ppRes[0].json.bodies) &&
        ppRes[0].json.bodies.length === 3 &&
        ppRes[0].json.summary[0].seat === 'sol' &&
        ppRes[0].json.summary[0].node === 'Panel Reserve direct' &&
        ppRes[0].json.summary[0].substitute === true,
        JSON.stringify(ppRes && ppRes[0] && ppRes[0].json && ppRes[0].json.summary && ppRes[0].json.summary[0])
      );
    }
  }
}

async function main() {
  try {
    const { WFs, unMain } = await runStaticChecks();
    await runPillarTests(WFs, unMain);
  } catch (e) {
    failed++;
    failures.push('UNCAUGHT EXCEPTION: ' + (e.stack || e.message));
  }
  console.log(`\n=== VERIFY_REV13 SUMMARY: ${passed} passed, ${failed} failed ===`);
  if (failures.length) {
    console.error('FAILURES:\n' + failures.join('\n'));
    process.exit(1);
  }
}

main();
