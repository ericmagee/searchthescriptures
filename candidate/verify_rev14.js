#!/usr/bin/env node
'use strict';
// candidate/verify_rev14.js
// Comprehensive verification suite for PACKAGE: REV14-QWEN-DIRECT (ZERO live writes).

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const C = require('../tools/libcore');
const { unpack } = require('../tools/unpack_lib');

const ROOT = path.resolve(__dirname, '..');
const SNAP = path.join(ROOT, 'live_snapshots');
const CAND = path.join(ROOT, 'candidate');

const QWEN_URL = 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions';
const QWEN_CRED_ID = 'fGKTN4cTXlfr9fGp';
const QWEN_CRED_NAME = 'Qwen API Key';

const FORBIDDEN_04_KEYS = new Set([
  'reasoning',
  'effort',
  'reasoning_effort',
  'thinking',
  'thinkingConfig',
  'thinkingBudget',
  'thinking_budget',
  'budget_tokens'
]);

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(`${name}${detail ? ': ' + detail : ''}`);
  }
}

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function makeDollarMock(nodeOutputs = {}, customData = {}) {
  const map = new Map();
  for (const [k, v] of Object.entries(nodeOutputs)) map.set(k, v);
  const fn = function (nodeName) {
    if (!map.has(nodeName)) {
      return {
        isExecuted: false,
        all: () => [],
        first: () => { throw new Error(`Mock node not found/executed: ${nodeName}`); },
        itemMatching: () => { throw new Error(`Mock node itemMatching missing: ${nodeName}`); },
        params: { jsCode: '' }
      };
    }
    const spec = map.get(nodeName);
    if (typeof spec === 'function') return spec();
    if (spec && typeof spec === 'object' && ('isExecuted' in spec || 'params' in spec)) return spec;
    const arr = Array.isArray(spec) ? spec : [spec];
    const items = arr.map(x => (x && 'json' in x ? x : { json: x }));
    return {
      isExecuted: true,
      all: () => items,
      first: () => items[0],
      itemMatching: idx => items[idx] || items[0],
      params: { jsCode: '' }
    };
  };
  fn.customData = customData;
  return fn;
}

async function evalCodeNode(jsCode, { $inputItems = [{}], nodes = {}, executionId = '99999' } = {}) {
  const customData = {};
  const wrappedItems = $inputItems.map(x => (x && typeof x === 'object' && 'json' in x ? x : { json: x }));
  const $ = makeDollarMock(nodes, customData);
  const $input = {
    all: () => wrappedItems,
    first: () => wrappedItems[0],
    item: wrappedItems[0]
  };
  const $json = wrappedItems[0] ? wrappedItems[0].json : {};
  const $execution = {
    id: executionId,
    customData: {
      get: k => customData[k],
      set: (k, v) => { customData[k] = v; }
    }
  };
  const fn = new Function('$', '$input', '$json', '$execution', 'items', `return (async () => {\n${jsCode}\n})();`);
  return await fn($, $input, $json, $execution, wrappedItems);
}

function checkN8nExprCompile(wf, label) {
  const errs = [];
  const walk = (v, p) => {
    if (typeof v === 'string') {
      if (v.startsWith('={{') && v.endsWith('}}')) {
        const inner = v.slice(3, -2);
        if (inner.includes('}}')) errs.push(`${p}: adjacent }} inside expr`);
        try {
          new Function('$json', '$', '$input', '$execution', `return (${inner});`);
        } catch (e) {
          errs.push(`${p}: ${e.message}`);
        }
      }
    } else if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${p}[${i}]`));
    } else if (v && typeof v === 'object') {
      for (const [k, val] of Object.entries(v)) walk(val, `${p}.${k}`);
    }
  };
  for (const n of wf.nodes || []) walk(n.parameters, n.name);
  check(`expr_compile_${label}`, errs.length === 0, errs.slice(0, 5).join('; '));
}

function findForbiddenKeys(obj, trail = '') {
  const hits = [];
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => hits.push(...findForbiddenKeys(v, `${trail}[${i}]`)));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (FORBIDDEN_04_KEYS.has(k)) hits.push(`${trail}.${k}`);
      hits.push(...findForbiddenKeys(v, `${trail}.${k}`));
    }
  }
  return hits;
}

function runStaticChecks() {
  const PAIRS = [
    ['main', 'wf_main_rev13_readback.json', 'wf_main_rev14_candidate.json', 'revert_main_rev14.json', '82dbf49b-34e0-4020-9647-205e66512491'],
    ['child', 'wf_child_rev13_readback.json', 'wf_child_rev14_candidate.json', 'revert_child_rev14.json', 'fc9719f1-5f92-40ca-87ef-b1e3f67d576c'],
    ['direct_llm', 'wf_direct_llm_call_rev13_readback.json', 'wf_direct_llm_call_rev14_candidate.json', 'revert_direct_llm_call_rev14.json', 'cc674820-d82c-4505-876a-64fddcb9ef73'],
    ['ppj', 'wf_ppj_rev13_readback.json', 'wf_ppj_rev14_candidate.json', 'revert_ppj_rev14.json', 'c8656aae-818b-476c-8729-c06006f58922'],
    ['cure', 'wf_cure_rev13_readback.json', 'wf_cure_rev14_candidate.json', 'revert_cure_rev14.json', '966201a8-4dc4-4248-bf5d-40da3da24388'],
    ['early_alt', 'wf_early_alt_rev13_readback.json', 'wf_early_alt_rev14_candidate.json', 'revert_early_alt_rev14.json', 'be6107bb-b46d-4d71-aaed-3fb3899eea4d'],
  ];

  const WFs = {};
  const ORIGs = {};

  for (const [key, baseFile, candFile, revFile, expectedVid] of PAIRS) {
    const baseRaw = fs.readFileSync(path.join(SNAP, baseFile), 'utf8');
    const candRaw = fs.readFileSync(path.join(CAND, candFile), 'utf8');
    const revRaw = fs.readFileSync(path.join(CAND, revFile), 'utf8');

    check(`hygiene_${candFile}_no_cr`, !candRaw.includes('\r'));
    check(`hygiene_${candFile}_no_raw_emdash`, !candRaw.includes('\u2014'));
    check(`hygiene_${revFile}_no_cr`, !revRaw.includes('\r'));
    check(`hygiene_${revFile}_no_raw_emdash`, !revRaw.includes('\u2014'));

    const orig = JSON.parse(baseRaw);
    const wf = JSON.parse(candRaw);
    const rev = JSON.parse(revRaw);
    WFs[key] = wf;
    ORIGs[key] = orig;

    check(`versionId_${key}`, wf.versionId === expectedVid && orig.versionId === expectedVid, `got=${wf.versionId}`);
    check(`revert_${key}_base_sha`, rev.base_file_sha256 === sha256(baseRaw));
    check(`revert_${key}_cand_sha`, rev.cand_file_sha256 === sha256(candRaw));

    if (rev.base_snapshot) {
      check(`revert_${key}_nodes_match_orig`, JSON.stringify(rev.base_snapshot.nodes) === JSON.stringify(orig.nodes));
      check(`revert_${key}_conns_match_orig`, JSON.stringify(rev.base_snapshot.connections) === JSON.stringify(orig.connections));
    } else {
      const modMap = new Map((rev.base_snapshot_nodes || []).map(n => [n.name, n]));
      check(`revert_${key}_conns_match_orig`, JSON.stringify(rev.base_snapshot_connections) === JSON.stringify(orig.connections));
      check(`revert_${key}_mod_nodes_restore`, (rev.modified_nodes || []).every(nm => JSON.stringify(modMap.get(nm)) === JSON.stringify(orig.nodes.find(x => x.name === nm))));
    }

    for (const n of wf.nodes) {
      if (n.name === 'Shared Library') continue;
      if (n.parameters && typeof n.parameters.jsCode === 'string') {
        const ce = C.compileCheck(n.parameters.jsCode, `${key}:${n.name}`);
        check(`compile_${key}_${n.name}`, ce === null, ce || '');
      }
    }
    checkN8nExprCompile(wf, key);
  }

  for (const extraFile of ['patch_rev14.json', 'sql_rev14_qwen_direct.sql', 'build_rev14_children.js', 'build_rev14_main.js']) {
    const raw = fs.readFileSync(path.join(CAND, extraFile), 'utf8');
    check(`hygiene_${extraFile}_no_cr`, !raw.includes('\r'));
    check(`hygiene_${extraFile}_no_raw_emdash`, !raw.includes('\u2014'));
  }

  // Unpack V1..V5 on Main & Child
  const unMain = unpack(path.join(CAND, 'wf_main_rev14_candidate.json'), null);
  check('unpack_main_V1..V5_ok', unMain.report.ok, JSON.stringify(unMain.report.failures));
  const unChild = unpack(path.join(CAND, 'wf_child_rev14_candidate.json'), null, { libFrom: path.join(CAND, 'wf_main_rev14_candidate.json') });
  check('unpack_child_V1..V5_ok', unChild.report.ok, JSON.stringify(unChild.report.failures));

  // Verify pointer-law script passes cleanly
  try {
    execFileSync('python', [
      path.join(ROOT, 'tools', 'verify_manual_pointers.py'),
      '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
      '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
      '--main-wf', path.join(CAND, 'wf_main_rev14_candidate.json')
    ], { stdio: 'pipe', encoding: 'utf8' });
    check('verify_manual_pointers_ok', true);
  } catch (e) {
    check('verify_manual_pointers_ok', false, e.stdout || e.stderr || e.message);
  }

  // Verify new Qwen HTTP nodes across all 4 subworkflows
  for (const [wfKey, httpName, swName, expectIdx, expectFallbackNode] of [
    ['direct_llm', 'Direct Call qwen', 'Direct Route', 7, null],
    ['ppj', 'Call qwen', 'Provider Route', 7, 'Provider Removed Reply'],
    ['cure', 'Cure Call qwen', 'Cure Call Route', 8, 'Provider Removed Stop'],
    ['early_alt', 'Early Alt Call qwen', 'Early Alt Route', 7, null],
  ]) {
    const wf = WFs[wfKey];
    const hn = wf.nodes.find(n => n.name === httpName);
    check(`http_${wfKey}_${httpName}_exists`, !!hn);
    if (hn) {
      check(`http_${wfKey}_${httpName}_url`, hn.parameters.url === QWEN_URL);
      check(`http_${wfKey}_${httpName}_cred`, hn.credentials && hn.credentials.httpHeaderAuth && hn.credentials.httpHeaderAuth.id === QWEN_CRED_ID && hn.credentials.httpHeaderAuth.name === QWEN_CRED_NAME);
      check(`http_${wfKey}_${httpName}_timeout`, hn.parameters.options && hn.parameters.options.timeout === 900000);
      check(`http_${wfKey}_${httpName}_onError`, hn.onError === 'continueRegularOutput');
      check(`http_${wfKey}_${httpName}_no_forbidden_keys`, findForbiddenKeys(hn.parameters).length === 0);
    }
    const sw = wf.nodes.find(n => n.name === swName);
    const conns = wf.connections[swName] && wf.connections[swName].main;
    check(`switch_${wfKey}_${swName}_idx_${expectIdx}`, Array.isArray(conns) && conns[expectIdx] && conns[expectIdx][0] && conns[expectIdx][0].node === httpName);
    if (expectFallbackNode) {
      check(`switch_${wfKey}_${swName}_fallback_idx_${expectIdx + 1}`, sw.parameters.fallbackOutput === 'extra' && conns[expectIdx + 1] && conns[expectIdx + 1][0] && conns[expectIdx + 1][0].node === expectFallbackNode);
    }
  }

  // Verify Main switches & executeWorkflow coverage (zero missed mimo- nodes)
  const mainWf = WFs.main;
  for (const stage of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
    const sw = mainWf.nodes.find(n => n.name === `${stage} Route`);
    const conns = mainWf.connections[`${stage} Route`].main;
    check(`main_sw_${stage}_route_8`, sw.parameters.numberOutputs === 8 && conns[7][0].node === `${stage} Call direct`);
  }
  for (const stage of ['C1B', 'D2B', 'C2B', 'D3B', 'C3B', 'D4B', 'C4B', 'C3G', 'C4G']) {
    const sw = mainWf.nodes.find(n => n.name === `${stage} Route`);
    const conns = mainWf.connections[`${stage} Route`].main;
    check(`main_sw_${stage}_route_9`,
      sw.parameters.numberOutputs === 9 &&
      sw.parameters.output === '={{ $json.resend ? $json.call.fam_idx : 8 }}' &&
      conns[7][0].node === `${stage} Call direct` &&
      conns[8][0].node === `${stage} Extract`
    );
  }
  for (const k of [1, 2, 3]) {
    const sw = mainWf.nodes.find(n => n.name === `Panel Judge ${k} Route`);
    const conns = mainWf.connections[`Panel Judge ${k} Route`].main;
    check(`main_sw_panel_${k}_8`, sw.parameters.numberOutputs === 8 && conns[7][0].node === `Panel Judge ${k} openrouter` && conns[8][0].node === 'Provider Removed Stop');
  }
  for (const [swName, target] of [
    ['Reserve Route', 'Panel Reserve direct'],
    ['Synthesis Judge Route', 'Synthesis Call direct'],
    ['Diagnostic Judge Route', 'Diagnostic Call direct'],
    ['Verdict Judge Route', 'Verdict Call direct'],
  ]) {
    const sw = mainWf.nodes.find(n => n.name === swName);
    const conns = mainWf.connections[swName].main;
    check(`main_sw_${swName}_8`, sw.parameters.numberOutputs === 8 && conns[7][0].node === target && conns[8][0].node === 'Provider Removed Stop');
  }
  for (const qrSw of ['QR Answer D Route', 'QR Answer C Route', 'QR Follow D Route', 'QR Follow C Route']) {
    const sw = mainWf.nodes.find(n => n.name === qrSw);
    check(`main_sw_${qrSw}_has_qwen`, sw.parameters.output.includes("'qwen'"));
  }
  // Ensure zero executeWorkflow nodes in Main or Child still have old mimo- tail without qwen4-max
  for (const [tag, wfObj] of [['main', WFs.main], ['child', WFs.child]]) {
    const missed = wfObj.nodes.filter(n => n.type === 'n8n-nodes-base.executeWorkflow').filter(n => {
      const s = JSON.stringify(n.parameters && n.parameters.workflowInputs && n.parameters.workflowInputs.value || {});
      return s.includes('mimo-') && !s.includes('qwen4-max');
    }).map(n => n.name);
    check(`exec_no_missed_${tag}`, missed.length === 0, missed.join(','));
  }

  return { WFs, ORIGs, unMain, unChild };
}

async function runSqlChecks() {
  const sql = fs.readFileSync(path.join(CAND, 'sql_rev14_qwen_direct.sql'), 'utf8');
  const liveDefs = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch_tmp', 'live_sql_defs_rev14.json'), 'utf8'));

  check('sql_begins_commits', sql.includes('\nBEGIN;\n') && sql.trimEnd().endsWith('COMMIT;'));
  check('sql_session_id', sql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  check('sql_prior_state_check', sql.includes('REV14 SQL abort:'));
  check('sql_qwen4max_model_config',
    sql.includes("SET provider   = 'qwen'") &&
    sql.includes("api_model  = 'qwen4-max'") &&
    sql.includes(`endpoint   = '${QWEN_URL}'`) &&
    sql.includes("WHERE seat = 'qwen4max'")
  );
  check('sql_legacy_qwen_untouched', !/WHERE\s+seat\s+(?:IN|=)\s*\(?'qwen'[,')]/i.test(sql.replace(/--[^\n]*/g, '')));
  check('sql_model_prices_qwen4_max',
    sql.includes("'qwen4-max'") &&
    sql.includes('1.50') && sql.includes('0.30') && sql.includes('4.50') &&
    sql.includes("'2026-11-30'")
  );
  check('sql_record_tokens_prefix_regex', sql.includes("'^(?:openai|google|anthropic|x-ai|xiaomi|deepseek|qwen)/'"));
  check('sql_ask494_grants_both',
    sql.includes('REVOKE ALL ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;') &&
    sql.includes('GRANT EXECUTE ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) TO postgres, service_role, lab_seat;') &&
    sql.includes('REVOKE ALL ON FUNCTION public.odv1_record_panel_alternates(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;') &&
    sql.includes('GRANT EXECUTE ON FUNCTION public.odv1_record_panel_alternates(uuid, jsonb, jsonb) TO postgres, service_role, lab_seat;')
  );
  check('sql_alternates_8_providers_and_guards',
    sql.includes("mc.seat <> 'mimo' AND mc.provider IN ('openrouter','openai','google','anthropic','xai','xiaomi','deepseek','qwen')") &&
    sql.includes("v_af = 'minimax'") &&
    sql.includes('G1: family % debates in this debate') &&
    sql.includes('G-SAME: % is the model of a debater in this debate') &&
    sql.includes('G2: % is the model of seat %') &&
    sql.includes('G3: % already sits on this panel')
  );

  // Compare live record_debate_row_tokens & odv1_record_panel_alternates defs vs staged SQL
  const rxStart = sql.indexOf('CREATE OR REPLACE FUNCTION public.record_debate_row_tokens(');
  const rxEnd = sql.indexOf('$function$;', rxStart) + '$function$'.length;
  const sqlRdt = sql.slice(rxStart, rxEnd).trim();
  const liveRdt = liveDefs.record_debate_row_tokens.def.trim();
  check('sql_rdt_diff_exact_only_regex', sqlRdt === liveRdt.replace('xiaomi|deepseek)/', 'xiaomi|deepseek|qwen)/'));

  const altStart = sql.indexOf('CREATE OR REPLACE FUNCTION public.odv1_record_panel_alternates(');
  const altEnd = sql.indexOf('$function$;', altStart) + '$function$'.length;
  const sqlAlt = sql.slice(altStart, altEnd).trim();
  const liveAlt = liveDefs.odv1_record_panel_alternates.def.trim();
  const expectedAlt = liveAlt
    .replace(
      "The alternates are the flow's reserve judges the openrouter alternate\n  -- call serves: an ACTIVE model_config row of provider openrouter and role engine; MiniMax never.",
      "The alternates are the flow's reserve judges the alternate\n  -- call serves: an ACTIVE model_config row of an admitted provider and role engine; MiniMax and mimo never."
    )
    .replace(
      "AND (mc.provider = 'openrouter' OR (mc.provider = 'xai' AND mc.api_model LIKE 'x-ai/%') OR (mc.provider = 'xiaomi' AND mc.api_model LIKE 'xiaomi/%')); -- pkgGRA2: grok through openrouter; pkgMIM2: mimo through openrouter",
      "AND mc.seat <> 'mimo' AND mc.provider IN ('openrouter','openai','google','anthropic','xai','xiaomi','deepseek','qwen');"
    )
    .replace(
      "RAISE EXCEPTION 'odv1_record_panel_alternates: % is not an active reserve seat the openrouter alternate call serves (provider openrouter, or xai with an x-ai/ model, or xiaomi with a xiaomi/ model), with a family', v_alt;",
      "RAISE EXCEPTION 'odv1_record_panel_alternates: % is not an active reserve seat the alternate call serves (admitted providers: openrouter, openai, google, anthropic, xai, xiaomi, deepseek, qwen; mimo excluded), with a family', v_alt;"
    );
  const diffAt = (() => { for (let k = 0; k < Math.max(sqlAlt.length, expectedAlt.length); k++) if (sqlAlt[k] !== expectedAlt[k]) return `${k}: ${sqlAlt.slice(Math.max(0,k-20),k+40)} !== ${expectedAlt.slice(Math.max(0,k-20),k+40)}`; return ''; })();
  check('sql_alternates_exact_diff_only_provider_clause', sqlAlt === expectedAlt, diffAt);

  // Simulate SQL model normalization on direct 'qwen4-max' and 'qwen/qwen4-max'
  const sqlNorm = m => String(m || '').trim().toLowerCase()
    .replace(/^models\//, '')
    .replace(/^(?:openai|google|anthropic|x-ai|xiaomi|deepseek|qwen)\//, '')
    .replace(/^(claude-[a-z-]+-)(\d+)\.(\d+)/, '$1$2-$3');
  check('sql_norm_qwen4max_bare', sqlNorm('qwen4-max') === 'qwen4-max');
  check('sql_norm_qwen4max_prefixed', sqlNorm('qwen/qwen4-max') === 'qwen4-max');
}

async function runSubworkflowRuntimeTests(WFs) {
  const sysMsg = { role: 'system', content: 'SYS PROMPT' };
  const userMsg = { role: 'user', content: 'USER PROMPT' };

  // 1. ODV1 Direct LLM Call
  const directPrep = WFs.direct_llm.nodes.find(n => n.name === 'Prepare Direct Request').parameters.jsCode;
  const directNorm = WFs.direct_llm.nodes.find(n => n.name === 'Normalize Direct Response').parameters.jsCode;

  const [qDirect] = await evalCodeNode(directPrep, {
    $inputItems: [{
      fam: 'qwen',
      model: 'qwen4-max',
      stage: 'd1',
      conv_id: 'c1',
      body: {
        model: 'qwen4-max',
        max_tokens: 32000,
        messages: [sysMsg, userMsg],
        reasoning: { enabled: true },
        reasoning_effort: 'high',
        thinking: { type: 'enabled' },
        prompt_cache_key: 'should-strip',
        prompt_cache_retention: '24h'
      }
    }]
  });
  check('rt_direct_qwen_idx_7', qDirect.json.route_idx === 7 && qDirect.json.fam === 'qwen' && qDirect.json.model === 'qwen4-max');
  check('rt_direct_qwen_clean_body',
    findForbiddenKeys(qDirect.json.req_body).length === 0 &&
    qDirect.json.req_body.model === 'qwen4-max' &&
    qDirect.json.req_body.max_tokens === 32000 &&
    qDirect.json.req_body.temperature === undefined &&
    qDirect.json.req_body.response_format === undefined &&
    qDirect.json.req_body.prompt_cache_key === undefined &&
    qDirect.json.req_body.prompt_cache_retention === undefined &&
    typeof qDirect.json.req_body.messages[0].content === 'string' &&
    typeof qDirect.json.req_body.messages[1].content === 'string'
  );

  // Auto-detect bare qwen4-max and qwen/qwen4-max when fam=''
  const [qAuto1] = await evalCodeNode(directPrep, { $inputItems: [{ fam: '', model: 'qwen4-max', body: { max_tokens: 16000, messages: [userMsg] } }] });
  const [qAuto2] = await evalCodeNode(directPrep, { $inputItems: [{ fam: '', model: 'qwen/qwen4-max', body: { max_tokens: 16000, messages: [userMsg] } }] });
  check('rt_direct_autodetect_bare_qwen4max', qAuto1.json.fam === 'qwen' && qAuto1.json.route_idx === 7 && qAuto1.json.model === 'qwen4-max');
  check('rt_direct_autodetect_prefixed_qwen4max', qAuto2.json.fam === 'qwen' && qAuto2.json.route_idx === 7 && qAuto2.json.model === 'qwen4-max');

  // Negative controls: legacy OpenRouter qwen models stay openrouter (route 5)
  const [or38] = await evalCodeNode(directPrep, { $inputItems: [{ fam: '', model: 'qwen/qwen3.8-max-0902', body: { max_tokens: 8000, messages: [sysMsg, userMsg] } }] });
  const [orDash] = await evalCodeNode(directPrep, { $inputItems: [{ fam: '', model: 'qwen/qwen-4-max', body: { max_tokens: 8000, messages: [sysMsg, userMsg] } }] });
  const [orExplicit] = await evalCodeNode(directPrep, { $inputItems: [{ fam: 'openrouter', model: 'qwen4-max', body: { max_tokens: 8000, messages: [sysMsg, userMsg] } }] });
  check('neg_direct_legacy_qwen38_stays_openrouter', or38.json.fam === 'openrouter' && or38.json.route_idx === 5);
  check('neg_direct_legacy_qwen_hyphen4_stays_openrouter', orDash.json.fam === 'openrouter' && orDash.json.route_idx === 5);
  check('neg_direct_explicit_openrouter_preserved', orExplicit.json.fam === 'openrouter' && orExplicit.json.route_idx === 5);

  const tokenPlanReply = {
    id: 'chatcmpl-tp-1',
    model: 'qwen4-max',
    choices: [{ index: 0, message: { role: 'assistant', content: 'DEFENDER R1 TEXT' }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 10000, completion_tokens: 1500, total_tokens: 11500, prompt_tokens_details: { cached_tokens: 6000 }, completion_tokens_details: { reasoning_tokens: 200 } }
  };
  const [normQ] = await evalCodeNode(directNorm, { $inputItems: [tokenPlanReply], nodes: { 'Prepare Direct Request': [{ fam: 'qwen', model: 'qwen4-max' }] } });
  check('rt_direct_norm_preserves_qwen_reply_and_usage',
    normQ.json.choices[0].message.content === 'DEFENDER R1 TEXT' &&
    normQ.json.usage.prompt_tokens_details.cached_tokens === 6000 &&
    normQ.json.model === 'qwen4-max'
  );

  // 2. PPJ workflow
  const ppjPrep = WFs.ppj.nodes.find(n => n.name === 'Prepare PPJ Request').parameters.jsCode;
  const [pQ] = await evalCodeNode(ppjPrep, {
    $inputItems: [{ body: { ppj_provider: 'qwen', seat: 'qwen4max', run_token: 'rt1', ppj_slot: 2, conv_id: 'c1', body: { model: 'qwen4-max', max_tokens: 16000, messages: [sysMsg, userMsg] } } }]
  });
  check('rt_ppj_qwen_idx_7', pQ.json.route_idx === 7 && pQ.json.fam === 'qwen' && pQ.json.model === 'qwen4-max');
  const [pAnt] = await evalCodeNode(ppjPrep, {
    $inputItems: [{ body: { ppj_provider: 'anthropic', seat: 'opus', run_token: 'rt1', ppj_slot: 1, conv_id: 'c1', body: { model: 'anthropic/claude-opus-5.5', max_tokens: 8000, messages: [userMsg] } } }]
  });
  check('rt_ppj_anthropic_still_6', pAnt.json.route_idx === 6);

  // 3. Cure workflow
  const curePrep = WFs.cure.nodes.find(n => n.name === 'Prepare Cure Request').parameters.jsCode;
  const [cQ] = await evalCodeNode(curePrep, {
    $inputItems: [{ route: 8, parent_exec: 'e1', body: { model: 'qwen4-max', max_tokens: 8000, messages: [userMsg] }, item: { seat: 'qwen4max', run_token: 'rt1', cure: { fam: 'qwen', seat: 'qwen4max' } } }]
  });
  const [cSkip] = await evalCodeNode(curePrep, { $inputItems: [{ route: 6, parent_exec: 'e1', item: { cure: { skip: 'none', items: [] } } }] });
  const [cAnt] = await evalCodeNode(curePrep, {
    $inputItems: [{ route: 7, parent_exec: 'e1', body: { model: 'anthropic/claude-opus-5.5', max_tokens: 8000, messages: [userMsg] }, item: { seat: 'opus', run_token: 'rt1', cure: { fam: 'anthropic', seat: 'opus' } } }]
  });
  const [cBad] = await evalCodeNode(curePrep, { $inputItems: [{ route: 9, parent_exec: 'e1', item: {} }] });
  check('rt_cure_qwen_idx_8', cQ.json.route_idx === 8 && cQ.json.fam === 'qwen' && cQ.json.req_body.model === 'qwen4-max');
  check('rt_cure_skip_still_6', cSkip.json.route_idx === 6);
  check('rt_cure_anthropic_still_7', cAnt.json.route_idx === 7);
  check('neg_cure_invalid_route_9_minus1', cBad.json.route_idx === -1);

  // 4. Early Alt workflow
  const eaPrep = WFs.early_alt.nodes.find(n => n.name === 'Prepare Early Alt Request').parameters.jsCode;
  const [eaQ] = await evalCodeNode(eaPrep, {
    $inputItems: [{ alt: { fam: 'qwen', seat: 'qwen4max', api_model: 'qwen4-max', body: { model: 'qwen4-max', max_tokens: 16000, messages: [sysMsg, userMsg] } }, early: { run_token: 'rt1', exec: '99' } }]
  });
  check('rt_early_alt_qwen_idx_7', eaQ.json.route_idx === 7 && eaQ.json.fam === 'qwen' && eaQ.json.req_body.model === 'qwen4-max');

  // 5. Child 1 R2 Alt Seated + inline executeWorkflow expressions
  const r2SeatedCode = WFs.child.nodes.find(n => n.name === 'R2 Alt Seated').parameters.jsCode;
  const r2AltRows = [
    { alt: { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', body: { model: 'qwen4-max', messages: [] } } },
    { alt: { seat: 'glm', api_model: 'z-ai/glm-5.3', body: { model: 'z-ai/glm-5.3', messages: [] } } }
  ];
  const [r2Out] = await evalCodeNode(r2SeatedCode, {
    $inputItems: [{}],
    nodes: {
      'R2 Alternate Merge Seat': [{ alternates_seated: [{ alternate_seat: 'qwen4max', removed_seat: 'sol', alternate_api_model: 'qwen4-max' }, { alternate_seat: 'glm', removed_seat: 'spark', alternate_api_model: 'z-ai/glm-5.3' }], bodies: [] }],
      'R2 Alternate Build': r2AltRows,
      'Init Seats': [{ run_token: 'rt1' }]
    }
  });
  check('rt_child1_r2_alt_seated_preserves_fam', r2Out.json.judges.length === 2 && r2Out.json.judges[0].fam === 'qwen' && r2Out.json.judges[1].fam === 'openrouter');

  const r2CureExpr = WFs.child.nodes.find(n => n.name === 'R2 Alternate Cure Call openrouter').parameters.workflowInputs.value.route.slice(3, -2);
  const fnR2Cure = new Function('$json', '$', `return (${r2CureExpr});`);
  check('rt_child1_r2_cure_qwen_8', fnR2Cure({ cure: { fam: 'qwen', model: 'qwen4-max' } }) === 8);
  check('rt_child1_r2_cure_qwen4max_autofam_8', fnR2Cure({ cure: { fam: '', model: 'qwen4-max' } }) === 8);
  check('rt_child1_r2_cure_legacy_qwen38_5', fnR2Cure({ cure: { fam: '', model: 'qwen/qwen3.8-max-0902' } }) === 5);
}

async function runMainRuntimeTests(WFs, unMain) {
  const mainWf = WFs.main;
  const libLines = unMain.parts.lines;
  const slRaw = mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const slMock = { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: slRaw } };
  const dryMock = { isExecuted: false, all: () => [], first: () => ({ json: {} }) };

  const MODEL_ROWS_REV14 = [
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
    { seat: 'qwen4max', family: 'qwen', provider: 'qwen', api_model: 'qwen4-max', max_tokens: 131072, active: true },
    { seat: 'qwen', family: 'qwen', provider: 'openrouter', api_model: 'qwen/qwen3.8-max-0902', max_tokens: 32000, active: false },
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
  const acceptAllPayload = {
    seats: MODEL_ROWS_REV14.filter(r => r.active).map(r => ({
      seat: r.seat, placed: true, status: 'ACCEPT', lines: {},
      exchange: [{ role: 'user', content: 'POSTURE' }, { role: 'assistant', content: 'ACCEPT: YES' }]
    }))
  };

  const initCode = mainWf.nodes.find(n => n.name === 'Init Seats').parameters.jsCode;
  const resolveCode = mainWf.nodes.find(n => n.name === 'Resolve Seats').parameters.jsCode;
  const acceptBuildCode = mainWf.nodes.find(n => n.name === 'Accept Build').parameters.jsCode;

  // Scenario A: sol62 (def) vs spark (ch) -> qwen4max is Panel Judge 2 (fam='qwen')!
  const trigPanel = { topic: 'T', defender: { engine: 'sol62', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' }, judge_mode: 'both', single_judge: 'qwen4max' };
  const acceptLazyQ = await evalCodeNode(acceptBuildCode, {
    $inputItems: MODEL_ROWS_REV14,
    nodes: { 'Shared Library': slMock, 'Debate Start': [trigPanel], 'Dry Run Config': dryMock, 'Accept Models': MODEL_ROWS_REV14, 'Judge Order Read': [JUDGE_ORDER_V10] }
  });
  const accQRow = acceptLazyQ.find(x => x.json.acc.seat === 'qwen4max');
  check('rt_accept_build_qwen4max_fam_qwen', !!accQRow && accQRow.json.acc.fam === 'qwen' && accQRow.json.acc.api_model === 'qwen4-max');

  const [initPanel] = await evalCodeNode(initCode, {
    $inputItems: [{ acc: acceptAllPayload, src: trigPanel }],
    nodes: { 'Accept Models': MODEL_ROWS_REV14, 'Judge Order Read': [JUDGE_ORDER_V10] }
  });
  const SP = initPanel.json;
  check('rt_panel_qwen4max_seated_on_panel', SP.panel_order[1] === 'qwen4max' && !SP.panel_order.includes('qwen'));

  // Test Lazy Accept SJ Check when single_judge='qwen4max'
  const SP_SJQ = { ...SP, single_judge: 'qwen4max' };
  const lazySjCode = mainWf.nodes.find(n => n.name === 'Lazy Accept SJ Check').parameters.jsCode;
  const [lazySjOut] = await evalCodeNode(lazySjCode, {
    $inputItems: [{}],
    nodes: { 'Shared Library': slMock, 'Init Seats': [SP_SJQ], 'Accept Models': MODEL_ROWS_REV14, 'Accept Final': [{ acc: { seats: [] } }] }
  });
  check('rt_lazy_accept_sj_qwen4max_fam_qwen', lazySjOut.json.needs_accept === true && lazySjOut.json.fam === 'qwen' && lazySjOut.json.api_model === 'qwen4-max', JSON.stringify({ sj: SP_SJQ.single_judge, lazySjOut: lazySjOut.json }));

  // Test Init Seats when qwen4max is an ALTERNATE in JUDGE_ORDER_ALT
  const JUDGE_ORDER_ALT = { ...JUDGE_ORDER_V10, panel: ['gemini', 'sol', 'opus'], alternate: ['sol62', 'spark', 'qwen4max', 'argon'] };
  const trigAlt = { topic: 'T', defender: { engine: 'hydrogen', profile: 'plain' }, challenger: { engine: 'grok', profile: 'plain' }, judge_mode: 'both', single_judge: 'sol' };
  const [initAlt] = await evalCodeNode(initCode, {
    $inputItems: [{ acc: acceptAllPayload, src: trigAlt }],
    nodes: { 'Accept Models': MODEL_ROWS_REV14, 'Judge Order Read': [JUDGE_ORDER_ALT] }
  });
  check('rt_alt_order_includes_qwen4max', initAlt.json.alt_order.includes('qwen4max'));

  // Scenario B: qwen4max (def) vs grok (ch) -> qwen4max as debater!
  const trigDeb = { topic: 'T', defender: { engine: 'qwen4max', profile: 'oracle' }, challenger: { engine: 'grok', profile: 'plain' }, judge_mode: 'both', single_judge: 'sol' };
  const [initDeb] = await evalCodeNode(initCode, {
    $inputItems: [{ acc: acceptAllPayload, src: trigDeb }],
    nodes: { 'Accept Models': MODEL_ROWS_REV14, 'Judge Order Read': [JUDGE_ORDER_V10] }
  });
  const SD = initDeb.json;
  check('rt_init_qwen4max_debater_fam', SD.defender.fam === 'qwen' && !SD.panel_order.includes('qwen4max'));
  const [rsDebOut] = await evalCodeNode(resolveCode, {
    $inputItems: [SD],
    nodes: { 'Init Seats': [SD], 'Fetch Models': MODEL_ROWS_REV14, 'Fetch Drift Guards': [], 'Fetch Tensions': [], 'Shared Library': slMock }
  });
  const RSD = rsDebOut.json;
  check('rt_resolve_qwen4max_debater', RSD.defender.fam === 'qwen' && RSD.defender.model === 'qwen4-max');

  const [rsPanelOut] = await evalCodeNode(resolveCode, {
    $inputItems: [SP],
    nodes: { 'Init Seats': [SP], 'Fetch Models': MODEL_ROWS_REV14, 'Fetch Drift Guards': [], 'Fetch Tensions': [], 'Shared Library': slMock }
  });
  const RSP = rsPanelOut.json;
  check('rt_resolve_panel_qwen4max_fam', RSP.judges[1].seat === 'qwen4max' && RSP.judges[1].fam === 'qwen' && RSP.judges[1].api_model === 'qwen4-max');

  // Resolve Seats with qwen4max in alternates
  const [rsAltOut] = await evalCodeNode(resolveCode, {
    $inputItems: [initAlt.json],
    nodes: { 'Init Seats': [initAlt.json], 'Fetch Models': MODEL_ROWS_REV14, 'Fetch Drift Guards': [], 'Fetch Tensions': [], 'Shared Library': slMock }
  });
  check('rt_resolve_alternates_qwen4max_fam', rsAltOut.json.alternates.some(a => a.seat === 'qwen4max' && a.fam === 'qwen' && a.api_model === 'qwen4-max'));

  // Debater D1 Build + D2B B-switch expr check
  const d1Code = mainWf.nodes.find(n => n.name === 'D1 Build').parameters.jsCode;
  const [d1Out] = await evalCodeNode(d1Code, {
    $inputItems: [{ topic: SD.topic, fref: 'REFS', posline: 'P', guard_block: '' }],
    nodes: {
      'Shared Library': slMock, 'Init with Guards': [{ topic: SD.topic, fref: 'REFS', posline: 'P', guard_block: '', dpos: "the record's reading", cpos: 'the standard reading', run_token: SD.run_token }],
      'Resolve Seats': [RSD], 'Init Seats': [SD]
    }
  });
  check('rt_d1_build_qwen4max_idx_7_clean',
    d1Out.json.call &&
    d1Out.json.call.fam === 'qwen' &&
    d1Out.json.call.fam_idx === 7 &&
    d1Out.json.call.body.model === 'qwen4-max' &&
    d1Out.json.call.body.response_format === undefined &&
    d1Out.json.call.body.temperature === undefined &&
    findForbiddenKeys(d1Out.json.call.body).length === 0
  );

  // Verify ALL 8 debater FAMS arrays have qwen at index 7
  for (const r of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
    const code = mainWf.nodes.find(n => n.name === `${r} Build`).parameters.jsCode;
    check(`rt_${r}_fams_index_7_qwen`, code.includes("const FAMS=['anthropic','openai','gemini','grok','mimo','openrouter','deepseek','qwen'];"));
  }
  const c1bExpr = mainWf.nodes.find(n => n.name === 'C1B Route').parameters.output.slice(3, -2);
  const fnC1b = new Function('$json', `return (${c1bExpr});`);
  check('rt_c1b_route_resend_qwen_7', fnC1b({ resend: true, call: { fam_idx: 7 } }) === 7);
  check('rt_c1b_route_no_resend_extract_8', fnC1b({ resend: false }) === 8);

  // Panel Build + Reserve Build + Panel Judges Prep + Alt Seated
  const pbCode = mainWf.nodes.find(n => n.name === 'Panel Build').parameters.jsCode;
  const pjpCode = mainWf.nodes.find(n => n.name === 'Panel Judges Prep').parameters.jsCode;
  const pad = s => s + ' ' + 'record '.repeat(60);
  const finalStub = [{ topic: SP.topic, cr1: pad('c1'), gr1: pad('g1'), cr2: pad('c2'), gr2: pad('g2'), cr3: pad('c3'), dr3: pad('d3'), cr4: pad('c4'), dr4: pad('d4'), synthesis: pad('SYN'), independent_verdict_raw: 'VERDICT: HELD', verdict_tag: 'HELD-1', gl: '', sd: '' }];

  const [pbOut] = await evalCodeNode(pbCode, {
    $inputItems: finalStub,
    nodes: {
      'Shared Library': slMock, 'Final Output': finalStub, 'Init Seats': [SP], 'Init with Guards': [{ topic: SP.topic, posline: 'P', fref: '', guard_block: '', d_served: [], c_served: [] }],
      'Resolve Seats': [RSP], 'Fetch Models': MODEL_ROWS_REV14, 'Accept Final': [{ acc: acceptAllPayload }],
      'Check Save': [{ debate_id: '00000000-0000-0000-0000-000000000001' }],
      'Anticheat Record': dryMock, 'Close Enforcer Record': dryMock, 'Regrade Load': dryMock, 'Regrade Row': dryMock, 'Quote Report': dryMock,
      'D1 Extract': [{ raw: 'c1' }], 'C1B Extract': [{ raw: 'g1' }], 'D2B Extract': [{ raw: 'c2' }], 'C2B Extract': [{ raw: 'g2' }],
      'D3B Extract': [{ raw: 'c3' }], 'C3B Extract': [{ raw: 'd3' }], 'D4B Extract': [{ raw: 'c4' }], 'C4B Extract': [{ raw: 'd4' }],
      'Build Synthesis': [{ synthesis: 'SYN' }], 'Build Independent Verdict': [{ independent_verdict_raw: 'VERDICT', verdict_tag: 'HELD-1' }]
    }
  });
  const qPanelJudge = pbOut.json.judges[1];
  check('rt_panel_build_qwen4max_jidx_7_no_resp_fmt',
    qPanelJudge.seat === 'qwen4max' &&
    qPanelJudge.fam === 'qwen' &&
    qPanelJudge.jidx === 7 &&
    qPanelJudge.jidx0 === 7 &&
    qPanelJudge.body.model === 'qwen4-max' &&
    qPanelJudge.body.response_format === undefined
  );
  const rbCode = mainWf.nodes.find(n => n.name === 'Reserve Build').parameters.jsCode;
  const RS_RESQ = {
    ...RSP,
    reserve: { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', max_tokens: 131072 }
  };
  const [rbOut] = await evalCodeNode(rbCode, {
    $inputItems: [pbOut.json],
    nodes: {
      'Shared Library': slMock,
      'Panel Build': [pbOut.json],
      'Panel Check': [{ sub: { slot: 0, seat: 'qwen4max', failed_seat: 'gemini', failure_kind: 'error', reason: 'timeout' } }],
      'QR Merge': dryMock,
      'Init Seats': [SP],
      'Resolve Seats': [RS_RESQ],
      'Fetch Models': MODEL_ROWS_REV14,
      'Accept Final': [{ acc: acceptAllPayload }],
      'Lazy Accept Reserve Merge': dryMock
    }
  });
  check('rt_reserve_build_qwen4max_jidx0_7',
    rbOut.json.seat === 'qwen4max' && rbOut.json.fam === 'qwen' && rbOut.json.jidx0 === 7 && rbOut.json.body.model === 'qwen4-max' && rbOut.json.body.response_format === undefined
  );
  const pjpOut = await evalCodeNode(pjpCode, { $inputItems: [{}], nodes: { 'Panel Build': [pbOut.json] } });
  check('rt_ppj_prep_slot2_qwen', pjpOut.length === 3 && pjpOut[1].json.ppj_slot === 2 && pjpOut[1].json.ppj_provider === 'qwen' && pjpOut[1].json.api_model === 'qwen4-max');

  const altSeatedCode = mainWf.nodes.find(n => n.name === 'Alt Seated').parameters.jsCode;
  const mainAltRows = [
    { alt: { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', body: { model: 'qwen4-max' } } },
    { alt: { seat: 'glm', api_model: 'z-ai/glm-5.3', body: { model: 'z-ai/glm-5.3' } } }
  ];
  const [altOut] = await evalCodeNode(altSeatedCode, {
    $inputItems: [{}],
    nodes: {
      'Alternate Merge Seat': [{ alternates_seated: [{ alternate_seat: 'qwen4max', removed_seat: 'sol', alternate_api_model: 'qwen4-max' }, { alternate_seat: 'glm', removed_seat: 'spark', alternate_api_model: 'z-ai/glm-5.3' }], bodies: [] }],
      'Alternate Build': mainAltRows,
      'Init Seats': [{ run_token: 'rt1' }]
    }
  });
  check('rt_main_alt_seated_preserves_fam', altOut.json.judges.length === 2 && altOut.json.judges[0].fam === 'qwen' && altOut.json.judges[1].fam === 'openrouter');

  // Build Independent Verdict & Build Diagnostic Prompt with single_judge='qwen4max' + Build Synthesis
  const bdvCode = mainWf.nodes.find(n => n.name === 'Build Independent Verdict').parameters.jsCode;
  const diagCode = mainWf.nodes.find(n => n.name === 'Build Diagnostic Prompt').parameters.jsCode;
  const synCode = mainWf.nodes.find(n => n.name === 'Build Synthesis').parameters.jsCode;
  const extStub = [{ labelled: 'ROUND', usage: { prompt_tokens: 100, completion_tokens: 20 } }];
  const iwgStub = [{ topic: SP.topic, fref: '', posline: 'Defender: the record reading.', d_served: [], c_served: [] }];

  const [synOut] = await evalCodeNode(synCode, {
    $inputItems: extStub,
    nodes: {
      'Shared Library': slMock, 'Resolve Seats': [RSP], 'Init Seats': [SP], 'Init with Guards': iwgStub, 'Fetch Models': MODEL_ROWS_REV14,
      'D1 Extract': extStub, 'C1B Extract': extStub, 'D2B Extract': extStub, 'C2B Extract': extStub, 'D3B Extract': extStub, 'C3B Extract': extStub, 'D4B Extract': extStub, 'C4B Extract': extStub
    }
  });
  check('rt_build_synthesis_stays_deepseek_0', synOut.json.fam === 'deepseek' && synOut.json.jidx === 0 && synOut.json.judge_model === 'deepseek-flash');

  const [bdvOut] = await evalCodeNode(bdvCode, {
    $inputItems: [{ ...finalStub[0], requestBody: { model: 'deepseek-flash', messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } }],
    nodes: {
      'Shared Library': slMock, 'Init Seats': [SP_SJQ], 'Init with Guards': iwgStub, 'Resolve Seats': [RSP], 'Fetch Models': MODEL_ROWS_REV14, 'Accept Final': [{ acc: acceptAllPayload }],
      'Anticheat Record': dryMock, 'Close Enforcer Record': dryMock, 'Final Output': finalStub, 'Build Synthesis': [{ synthesis: 'SYN' }], 'Regrade Row': dryMock, 'Quote Report': dryMock, 'Lazy Accept SJ Merge': dryMock
    }
  });
  check('rt_verdict_single_judge_qwen4max_7', bdvOut.json.fam === 'qwen' && bdvOut.json.jidx === 7 && bdvOut.json.judge_model === 'qwen4-max' && bdvOut.json.verdictBody.model === 'qwen4-max');

  const [diagOut] = await evalCodeNode(diagCode, {
    $inputItems: finalStub,
    nodes: {
      'Cure Check': finalStub, 'Resolve Seats': [RSP], 'Init Seats': [SP_SJQ], 'Init with Guards': iwgStub, 'Fetch Models': MODEL_ROWS_REV14,
      'D1 Extract': extStub, 'D2B Extract': extStub, 'Synthesis Normalizer': [{ choices: [{ message: { content: 'SYN' } }], usage: { prompt_tokens: 50, completion_tokens: 10 } }]
    }
  });
  check('rt_diag_single_judge_qwen4max_7', diagOut.json.fam === 'qwen' && diagOut.json.jidx === 7 && diagOut.json.judge_model === 'qwen4-max' && diagOut.json.requestBody.model === 'qwen4-max');

  // Verify MAP['Cure Build'] bugfix via rebuilt source (single judge qwen4max -> jidx=8, opus -> jidx=7)!
  const cureBuildSrc = C.rebuild(libLines, unMain.parts.map['Cure Build']);
  const cureInputItem = {
    debate_rule_violations: [{ rule: 'K-V', side: 'DEFENDER', link: 'D1', statement: 'BAD' }]
  };
  const cureCommonNodes = (bObj) => ({
    'Resolve Seats': [RSP],
    'Init Seats': [SP],
    'Accept Final': [{ acc: acceptAllPayload }],
    'Verdict Normalizer': [{ choices: [{ message: { content: 'VERDICT: HELD' } }] }],
    'D1 Extract': extStub, 'C1B Extract': extStub, 'D2B Extract': extStub, 'C2B Extract': extStub, 'D3B Extract': extStub, 'C3B Extract': extStub, 'D4B Extract': extStub, 'C4B Extract': extStub,
    'Build Independent Verdict': [bObj]
  });
  const [cbQ] = await evalCodeNode(cureBuildSrc, {
    $inputItems: [cureInputItem],
    nodes: cureCommonNodes({
      fam: 'qwen', jidx: 7, judge_model: 'qwen4-max', independent_verdict_raw: 'VERDICT: HELD',
      verdictBody: { model: 'qwen4-max', max_tokens: 16000, messages: [{ role: 'system', content: 'S' }, { role: 'user', content: '=== [CR1] ===\nx' }] }
    })
  });
  const [cbOp] = await evalCodeNode(cureBuildSrc, {
    $inputItems: [cureInputItem],
    nodes: cureCommonNodes({
      fam: 'anthropic', jidx: 6, judge_model: 'anthropic/claude-opus-5.5', independent_verdict_raw: 'VERDICT: HELD',
      verdictBody: { model: 'claude-opus-5-5', max_tokens: 16000, system: [{ type: 'text', text: 'S' }], messages: [{ role: 'user', content: '=== [CR1] ===\nx' }] }
    })
  });
  check('rt_cure_build_qwen4max_jidx_8', cbQ.json.cure && cbQ.json.cure.fam === 'qwen' && cbQ.json.cure.jidx === 8 && cbQ.json.cure.body.model === 'qwen4-max', JSON.stringify(cbQ.json.cure && { fam: cbQ.json.cure.fam, jidx: cbQ.json.cure.jidx, skip: cbQ.json.cure.skip }));
  check('rt_cure_build_opus_jidx_7_not_skip', cbOp.json.cure && cbOp.json.cure.fam === 'anthropic' && cbOp.json.cure.jidx === 7, JSON.stringify(cbOp.json.cure && { fam: cbOp.json.cure.fam, jidx: cbOp.json.cure.jidx, skip: cbOp.json.cure.skip }));

  // Inline Cure Call openrouter expression check for qwen4max (jidx=8, route=8) vs openrouter (5)
  const mainCureExpr = mainWf.nodes.find(n => n.name === 'Cure Call openrouter').parameters.workflowInputs.value.route.slice(3, -2);
  const fnMainCure = new Function('$json', '$', `return (${mainCureExpr});`);
  check('rt_main_cure_exec_qwen_8', fnMainCure({ cure: { fam: 'qwen', model: 'qwen4-max' } }) === 8);
  check('rt_main_cure_exec_legacy_qwen_5', fnMainCure({ cure: { fam: '', model: 'qwen/qwen3.8-max-0902' } }) === 5);

  // Question Round routing: live qwen4max + regrade qwen4-max + QR Answer D Route switch
  const qrFinalCode = mainWf.nodes.find(n => n.name === 'QR Final').parameters.jsCode;
  const qrMergeCode = mainWf.nodes.find(n => n.name === 'QR Merge').parameters.jsCode;
  const qrFollowBuildCode = mainWf.nodes.find(n => n.name === 'QR Follow Build').parameters.jsCode;
  const qSample = [{
    seat: 'gemini',
    retry: false,
    qs: {
      defender: { round: 'CR1', form: 'MEANING', term: 'witness', quote: 'This faithful witness stands cleanly.', earlier_round: null, earlier_quote: null },
      challenger: null
    },
    faults: { defender: [], challenger: ['no challenger question'] }
  }];
  const fSample = { cr1: 'This faithful witness stands cleanly.', gr1: 'Reply text.', cr2: 'C2 text.', gr2: 'G2 text.', cr3: 'C3 text.', dr3: 'D3 text.', cr4: 'C4 text.', dr4: 'D4 text.' };
  const [qrOut] = await evalCodeNode(qrFinalCode, {
    $inputItems: [{}],
    nodes: { 'Init Seats': [{ qr_enabled: true }], 'Resolve Seats': [RSD], 'Final Output': [fSample], 'QR Check': qSample, 'Regrade Load': dryMock, 'Regrade Row': dryMock }
  });
  check('rt_qr_final_qwen4max_routes_qwen', qrOut.json.route === 'qwen' && qrOut.json.model === 'qwen4-max', JSON.stringify(qrOut && qrOut.json));

  const [qrRgr] = await evalCodeNode(qrFinalCode, {
    $inputItems: [{}],
    nodes: { 'Init Seats': [{ qr_enabled: true }], 'Resolve Seats': [RSD], 'Final Output': [fSample], 'QR Check': qSample, 'Regrade Load': [{ f: fSample }], 'Regrade Row': [{ defender_model: 'qwen4-max', challenger_model: 'qwen/qwen-4-max' }] }
  });
  check('rt_qr_regrade_qwen4_max_routes_qwen', qrRgr.json.route === 'qwen' && qrRgr.json.model === 'qwen4-max', JSON.stringify(qrRgr && qrRgr.json));
  check('rt_qr_merge_and_follow_build_have_direct_routes',
    qrMergeCode.includes("'qwen'") && qrFollowBuildCode.includes("'qwen'") && qrFollowBuildCode.includes("'openai','gemini','grok','mimo','deepseek','qwen'")
  );

  const qrdSw = mainWf.nodes.find(n => n.name === 'QR Answer D Route').parameters.output.slice(3, -2);
  const fnQrdSw = new Function('$json', `return (${qrdSw});`);
  check('rt_qr_switch_qwen_routes_to_direct_2', fnQrdSw({ route: 'qwen' }) === 2);

  // Panel Tokens LIB[3866..3880] accounting test with Qwen TokenPlan usage
  const ptSrc = C.rebuild(libLines, unMain.parts.map['Panel Tokens']);
  check('rt_lib3867_includes_qwen_cure_node', libLines[3867].includes("'qwen'"));
  const ptMockNodes = {
    'Init Seats': [{ run_token: 'rt-qwen-test' }],
    'Build Save Body': [{ saveBody: { input_tokens: 100, output_tokens: 20, cache_write_tokens: 0, cache_read_tokens: 0 } }],
    'Panel Build': [pbOut.json],
    'Panel Payloads': [{ summary: [] }],
    'Panel Judge 2 openrouter': [{ id: 'cmpl-pj2', model: 'qwen4-max', usage: { prompt_tokens: 5000, completion_tokens: 800, prompt_tokens_details: { cached_tokens: 3000 } } }],
    'D1 Call direct': [{ id: 'cmpl-d1', model: 'qwen4-max', usage: { prompt_tokens: 10000, completion_tokens: 1500, prompt_tokens_details: { cached_tokens: 6000 }, completion_tokens_details: { reasoning_tokens: 200 } } }]
  };
  const [ptOut] = await evalCodeNode(ptSrc, { $inputItems: [{}], nodes: ptMockNodes });
  const qCall = (ptOut.json.calls || []).find(c => c.n === 'D1 Call direct');
  check('rt_panel_tokens_qwen_tokenplan_usage',
    !!qCall && qCall.f === 'other' && qCall.b === undefined && qCall.m === 'qwen4-max' && qCall.i === 4000 && qCall.cr === 6000 && qCall.o === 1500 &&
    ptOut.json.go === true && ptOut.json.p_input === 5100 && ptOut.json.p_cache_read === 3000 && ptOut.json.p_output === 820,
    JSON.stringify({ qCall, ptOut: ptOut.json })
  );
}

async function main() {
  try {
    const { WFs, unMain } = runStaticChecks();
    await runSqlChecks();
    await runSubworkflowRuntimeTests(WFs);
    await runMainRuntimeTests(WFs, unMain);
  } catch (e) {
    failed++;
    failures.push('UNCAUGHT: ' + (e.stack || e.message));
  }
  console.log(`\n=== VERIFY_REV14 SUMMARY: ${passed} passed, ${failed} failed ===`);
  if (failures.length) {
    console.error('FAILURES:\n' + failures.join('\n'));
    process.exit(1);
  }
}

main();
