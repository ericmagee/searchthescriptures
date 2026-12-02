#!/usr/bin/env node
'use strict';
/**
 * Standalone verification suite for Revision 22 Build Save Parity
 * (`candidate/rev22_ask701_build_save_parity/`).
 * Zero scratch/ runtime reads; supports:
 *   - default mode (checks against Rev 22B v2 Main on disk if present, else revert fallback)
 *   - --force-revert-fallback
 *   - clean-worktree isolation (temp dir containing ONLY tools/libcore.js + this folder)
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const C = require('../../tools/libcore');

const FORCE_REVERT = process.argv.includes('--force-revert-fallback');
const DIR = __dirname;
const ROOT = path.resolve(DIR, '../..');
const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const results = [];
function check(id, desc, fn) {
  try {
    const info = fn();
    results.push({ id, desc, pass: true, info: info || 'OK' });
    console.log(`[PASS] ${id}: ${desc}${info ? ' -- ' + info : ''}`);
  } catch (err) {
    results.push({ id, desc, pass: false, error: err && err.stack ? err.stack : String(err) });
    console.error(`[FAIL] ${id}: ${desc}\n${err && err.stack ? err.stack : err}`);
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest_rev22_build_save_parity.json'), 'utf8'));
const candRaw = fs.readFileSync(path.join(DIR, 'wf_main_rev22_bsb_candidate.json'), 'utf8');
const candWf = C.loadWorkflow(candRaw).wf;
const revertDoc = JSON.parse(fs.readFileSync(path.join(DIR, 'revert_main_rev22_bsb.json'), 'utf8'));
const patchDoc = JSON.parse(fs.readFileSync(path.join(DIR, 'patch_rev22_bsb_main.json'), 'utf8'));
const fixture = JSON.parse(fs.readFileSync(path.join(DIR, 'replay_data/rev22c_bsb_44407_fixture.json'), 'utf8'));

function reconstructBaseFromRevert(cWf, rev) {
  const w = JSON.parse(JSON.stringify(cWf));
  for (const mod of rev.modified_nodes) {
    const nd = w.nodes.find((n) => n.name === mod.node);
    assert(nd, `Missing node ${mod.node}`);
    assert.strictEqual(sha256(nd.parameters.jsCode), mod.cand_sha256);
    nd.parameters.jsCode = mod.base_jsCode;
    assert.strictEqual(sha256(nd.parameters.jsCode), mod.base_sha256);
  }
  return w;
}

const baseDiskPath = path.join(ROOT, 'candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json');
let baseMode = 'revert_fallback';
let baseWf;
if (!FORCE_REVERT && fs.existsSync(baseDiskPath)) {
  const baseDiskRaw = fs.readFileSync(baseDiskPath, 'utf8');
  assert.strictEqual(sha256(baseDiskRaw), revertDoc.base_file_sha256, 'Base disk sha256 mismatch');
  baseWf = C.loadWorkflow(baseDiskRaw).wf;
  baseMode = 'base_rev22b';
} else {
  baseWf = reconstructBaseFromRevert(candWf, revertDoc);
}

/**
 * Decode Panel Tokens __CU from Shared Library inside wf to cross-check
 * parity against Build Save Body directly.
 */
function loadPanelTokensCu(wf) {
  const T = wf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
  const a = T.indexOf('\n/*LIB*/') + 8;
  const b = T.lastIndexOf('\n/*MAP*/');
  const c = T.lastIndexOf('\n/*END*/');
  const mi = T.indexOf('\n/*MIDX*/\n', c);
  const li = T.indexOf('\n/*LIDX*/', c);
  const le = T.indexOf('\n', li + 9);
  const p = T.indexOf('\nPanel Tokens\t', mi + 9);
  const q = p + 14;
  const e = T.indexOf('\n', q);
  const t = T.indexOf('\t', q);
  const M = JSON.parse(T.slice(b + 8 + parseInt(T.slice(q, t), 36), b + 8 + parseInt(T.slice(t + 1, e), 36)));
  const U = [], G = {};
  for (const x of M.p) {
    if (typeof x === 'number') { if (G[x] == null) { G[x] = U.length; U.push(x); } }
    else if (typeof x[0] === 'number') for (let j = x[0]; j <= x[1]; j++) if (G[j] == null) { G[j] = U.length; U.push(j); }
  }
  const L = U.length ? JSON.parse('[' + U.map((k) => {
    const ix = li + 9 + k * 12;
    const s = parseInt(T.slice(ix, ix + 6), 36);
    const tt = parseInt(T.slice(ix + 6, ix + 12), 36);
    return T.slice(a + s, a + tt);
  }).join(',') + ']') : [];
  const src = M.p.map((el) => typeof el === 'number' ? L[G[el]] : typeof el[0] === 'string' ? el[0] : Array.from({ length: Math.max(0, el[1] - el[0] + 1) }, (_, j) => L[G[el[0] + j]]).join('\n')).join('\n');
  const cuSliceStart = src.indexOf('const __N=v=>Number(v)||0');
  const cuSliceEnd = src.indexOf('try{for(const f of __CL)');
  return new Function(`${src.slice(cuSliceStart, cuSliceEnd)}\nreturn __CU;`)();
}

/**
 * Execute the REAL Build Save Body jsCode verbatim in a controlled sandboxed $ / $input mock.
 */
function runRealBuildSaveBody(wf, nodeMapOverrides) {
  const bsbCode = wf.nodes.find((n) => n.name === 'Build Save Body').parameters.jsCode;
  const libCode = wf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;

  const defaultNodes = {
    'Init Seats': {
      isExecuted: true,
      items: [{
        json: {
          run_token: fixture.run_token,
          queue_id: 1,
          panel_expected: ['qwen4max', 'hydrogen', 'gemini'],
          defender: { engine: 'gpt-6.2-sol', profile: 'oracle' },
          challenger: { engine: 'muse-spark-1.3', profile: 'standard' }
        }
      }]
    },
    'Resolve Seats': {
      isExecuted: true,
      items: [{ json: { defender: { model: 'gpt-6.2-sol' }, challenger: { model: 'muse-spark-1.3' } } }]
    },
    'Init with Guards': {
      isExecuted: true,
      items: [{ json: { d_served: [], c_served: [] } }]
    },
    'Quote Report': { isExecuted: false, items: [] },
    'Fence Check': { isExecuted: true, items: [{ json: { fence: {} } }] },
    'Close Enforcer Record': { isExecuted: false, items: [] },
    'Build Synthesis': { isExecuted: false, items: [] },
    'L2 Count Plan': { isExecuted: false, items: [] },
    'Alternate Merge': { isExecuted: false, items: [] },
    'QR Merge': { isExecuted: false, items: [] }
  };
  const nodes = { ...defaultNodes, ...nodeMapOverrides };

  const makeNodeAccessor = (name) => {
    const rec = nodes[name];
    if (name === 'Shared Library') {
      return { isExecuted: true, params: { jsCode: libCode }, parameters: { jsCode: libCode } };
    }
    if (!rec || !rec.isExecuted) {
      return {
        isExecuted: false,
        first: () => { throw new Error(`${name} not executed`); },
        all: () => []
      };
    }
    const items = (rec.items || []).map((x) => (x && 'json' in x ? x : { json: x }));
    return {
      isExecuted: true,
      first: () => items[0],
      all: () => items
    };
  };

  const mainInput = [{
    json: {
      topic: 'Parity Test',
      gl: 18,
      cr1: 'D1 text',
      gr1: 'C1 text',
      cr2: 'D2 text',
      gr2: 'UNSUPPORTED-L4 PREMISES\n1. sample premise\nPREMISE COUNT: 1',
      cr3: "CHALLENGER'S UNSUPPORTED-L4 PREMISES\n1. sample premise\nPREMISE COUNT: 1",
      dr3: 'C3 text',
      cr4: 'D4 text',
      dr4: 'C4 text',
      synthesis: 'Synthesis text',
      independent_verdict_raw: 'VERDICT: HELD',
      sd: '2026-12-02',
      judge_model: 'deepseek-flash'
    }
  }];
  const $input = {
    first: () => mainInput[0],
    all: () => mainInput
  };

  const fn = new Function('$input', '$', bsbCode);
  return fn($input, makeNodeAccessor)[0].json.saveBody;
}

// ==================== T0.1 ====================
check('T0.1', 'Package artifacts, canon MD5s, ONLY Build Save Body modified, Shared Library unchanged & exact revert', () => {
  assert.strictEqual(manifest.strictly_offline, true);
  assert.strictEqual(manifest.child_changed, false);
  assert.strictEqual(sha256(candRaw), revertDoc.cand_file_sha256);

  const libCode = candWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
  const baseLibCode = baseWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
  assert.strictEqual(libCode, baseLibCode, 'Shared Library must stay 100% byte-identical');
  assert.strictEqual(sha256(libCode).slice(0, 16), manifest.lib_sha256_16);
  assert.deepStrictEqual(candWf.connections, baseWf.connections, 'Main connections must stay 100% identical');
  assert.strictEqual(candWf.nodes.length, baseWf.nodes.length);

  // Verify ONLY Build Save Body differs across ALL nodes
  const diffNodes = [];
  for (let i = 0; i < candWf.nodes.length; i++) {
    const cn = candWf.nodes[i];
    const bn = baseWf.nodes.find((x) => x.name === cn.name);
    assert(bn, `Missing base node ${cn.name}`);
    if (JSON.stringify(cn) !== JSON.stringify(bn)) diffNodes.push(cn.name);
  }
  assert.deepStrictEqual(diffNodes, ['Build Save Body'], `Unexpected modified nodes: ${diffNodes.join(', ')}`);

  // Compile all executable Main Code nodes (Shared Library is unpacked/verified via tools/unpack_lib.js) & check hygiene
  assert(libCode.includes('\n/*LIB*/') && libCode.includes('\n/*MAP*/') && libCode.includes('\n/*END*/'));
  for (const nd of candWf.nodes) {
    if (nd.type === 'n8n-nodes-base.code' && nd.name !== 'Shared Library') {
      assert.strictEqual(C.compileCheck(nd.parameters.jsCode, nd.name), null);
    }
  }
  const rep = patchDoc.ops[0].replace;
  assert(!/\r/.test(rep) && !/\u2014/.test(rep));
  assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(rep));

  // Verify revert reconstruction equals baseWf verbatim
  const revWf = reconstructBaseFromRevert(candWf, revertDoc);
  assert.deepStrictEqual(revWf.nodes, baseWf.nodes);
  assert.deepStrictEqual(revWf.connections, baseWf.connections);

  const diffMd = fs.readFileSync(path.join(DIR, 's1_verbatim_diffs.md'), 'utf8');
  assert(!/\r/.test(diffMd) && !/\u2014/.test(diffMd));
  assert(diffMd.includes('__OA_DIR_RE') && diffMd.includes('__ov'));
  return `base_mode=${baseMode} diff_nodes=[Build Save Body] lib_sha16=${manifest.lib_sha256_16} revert_exact=true`;
});

// ==================== T1.1 ====================
check('T1.1', 'Run 44407 pre-panel replay (call_costs[10..17, 19]): eliminates 230,941 cache_write_tokens while preserving ti/to/tcr parity', () => {
  // Reconstruct Extract nodes + Synthesis Normalizer matching call_costs[10..17, 19]
  const nodeNameToExtract = {
    'D1 Call direct': 'D1 Extract',
    'C1 Call direct': 'C1 Extract',
    'D2 Call direct': 'D2 Extract',
    'C2 Call direct': 'C2 Extract',
    'D3 Call direct': 'D3 Extract',
    'C3 Call direct': 'C3 Extract',
    'D4 Call direct': 'D4 Extract',
    'C4 Call direct': 'C4 Extract'
  };
  // Deterministic partition of 230,941 bogus OpenAI cache-write tokens across D1..D4 (exact Run 44407 stored tcw=230941)
  const bogusOpenAiCw = {
    'D1 Extract': 69500,
    'D2 Extract': 48615,
    'D3 Extract': 53161,
    'D4 Extract': 59665
  };
  assert.strictEqual(Object.values(bogusOpenAiCw).reduce((a, b) => a + b, 0), fixture.stored_pre_panel.cache_write_tokens);

  const mockNodes = {};
  for (const c of fixture.pre_panel_calls) {
    const extName = nodeNameToExtract[c.n];
    if (extName) {
      mockNodes[extName] = {
        isExecuted: true,
        items: [{
          json: {
            fam: c.f,
            model: c.m,
            usage: {
              input_tokens: (Number(c.i) || 0) + (Number(c.cr) || 0),
              output_tokens: Number(c.o) || 0,
              cache_creation_input_tokens: bogusOpenAiCw[extName] || 0,
              cache_read_input_tokens: Number(c.cr) || 0
            }
          }
        }]
      };
    } else if (c.n === 'Synthesis Call direct') {
      // deepseek-flash prompt_cache_miss_tokens + prompt_cache_hit_tokens
      mockNodes['Synthesis Normalizer'] = {
        isExecuted: true,
        items: [{
          json: {
            model: c.m,
            usage: {
              prompt_cache_miss_tokens: Number(c.i) || 0,
              prompt_cache_hit_tokens: Number(c.cr) || 0,
              completion_tokens: Number(c.o) || 0
            }
          }
        }]
      };
    }
  }

  const beforeSave = runRealBuildSaveBody(baseWf, mockNodes);
  assert.strictEqual(beforeSave.input_tokens, 1028549, 'BEFORE ti mismatch vs debate_result_44407');
  assert.strictEqual(beforeSave.output_tokens, 102594, 'BEFORE to mismatch vs debate_result_44407');
  assert.strictEqual(beforeSave.cache_write_tokens, 230941, 'BEFORE must reproduce bogus 230941');
  assert.strictEqual(beforeSave.cache_read_tokens, 454495, 'BEFORE tcr mismatch vs debate_result_44407');

  const afterSave = runRealBuildSaveBody(candWf, mockNodes);
  assert.strictEqual(afterSave.input_tokens, 1028549, 'AFTER ti parity broke');
  assert.strictEqual(afterSave.output_tokens, 102594, 'AFTER to parity broke');
  assert.strictEqual(afterSave.cache_write_tokens, 0, 'AFTER must zero OpenAI bogus cache_write_tokens');
  assert.strictEqual(afterSave.cache_read_tokens, 454495, 'AFTER tcr parity broke');
  return 'BEFORE=(1028549,102594,230941,454495) -> AFTER=(1028549,102594,0,454495)';
});

// ==================== T1.2 ====================
check('T1.2', 'OpenRouter overlap suppression (ov), OpenAI __normU direct guard, and cross-check vs Panel Tokens __CU', () => {
  const panelCu = loadPanelTokensCu(candWf);

  // Subcase A: OpenRouter ASK 632 overlap (cache_write_tokens === cached_tokens > 0) on BOTH __normU & __U
  const orOverlapEnvelope = {
    id: 'or-1',
    model: 'google/gemini-3.8-flash',
    usage: {
      prompt_tokens: 12000,
      completion_tokens: 800,
      total_tokens: 12800,
      cost: 0.012,
      prompt_tokens_details: { cached_tokens: 9000, cache_write_tokens: 9000 }
    }
  };
  const cuA = panelCu('Verdict', 0, orOverlapEnvelope);
  assert.strictEqual(cuA.ov, 1);

  const orOvNodes = {
    'Verdict Normalizer': { isExecuted: true, items: [{ json: orOverlapEnvelope }] },
    'C1 Extract': {
      isExecuted: true,
      items: [{
        json: {
          fam: 'openrouter',
          model: 'google/gemini-3.8-flash',
          usage: {
            input_tokens: 10000,
            output_tokens: 500,
            cache_creation_input_tokens: 4000,
            cache_read_input_tokens: 7500 // 10000 - 7500 - 4000 = -1500 < 0 -> ov
          }
        }
      }]
    }
  };
  const bOv = runRealBuildSaveBody(baseWf, orOvNodes);
  const aOv = runRealBuildSaveBody(candWf, orOvNodes);
  assert.strictEqual(bOv.cache_write_tokens, 13000);
  assert.strictEqual(aOv.cache_write_tokens, 0);
  assert.strictEqual(aOv.cache_read_tokens, 16500);
  assert.strictEqual(aOv.input_tokens, 22000);

  // Subcase B: OpenAI direct model variants (gpt-*, o3-*, o4-*, chatgpt-*) on __normU (Lazy Accept SJ / Cure / Diagnostic)
  const oaCases = [
    { node: 'Lazy Accept SJ Call', json: { id: 'o1', model: 'o3-pro', usage: { prompt_tokens: 4000, completion_tokens: 300, total_tokens: 4300, prompt_tokens_details: { cached_tokens: 1000, cache_write_tokens: 2500 } } } },
    { node: 'Lazy Accept SJ Return Call', json: { id: 'o2', model: 'openai/o4-mini', usage: { prompt_tokens: 3000, completion_tokens: 200, total_tokens: 3200, prompt_tokens_details: { cached_tokens: 500, cache_write_tokens: 1800 } } } },
    { node: 'Diagnostic Normalizer', json: { id: 'o3', model: 'chatgpt-4o-latest', usage: { prompt_tokens: 2000, completion_tokens: 100, total_tokens: 2100, prompt_tokens_details: { cached_tokens: 0, cache_write_tokens: 1200 } } } },
    { node: 'Cure Call openrouter', json: { id: 'o4', model: 'gpt-6.2-sol', usage: { prompt_tokens: 5000, completion_tokens: 400, total_tokens: 5400, prompt_tokens_details: { cached_tokens: 2000, cache_write_tokens: 3000 } } } }
  ];
  const oaNodes = {};
  for (const oc of oaCases) {
    assert.strictEqual(panelCu(oc.node, 0, oc.json).w5, 0, `Panel Tokens should set w5=0 for ${oc.json.model}`);
    oaNodes[oc.node] = { isExecuted: true, items: [{ json: oc.json }] };
  }
  const bOa = runRealBuildSaveBody(baseWf, oaNodes);
  const aOa = runRealBuildSaveBody(candWf, oaNodes);
  assert.strictEqual(bOa.cache_write_tokens, 8500);
  assert.strictEqual(aOa.cache_write_tokens, 0);
  assert.strictEqual(aOa.input_tokens, 14000);
  assert.strictEqual(aOa.output_tokens, 1000);
  assert.strictEqual(aOa.cache_read_tokens, 3500);
  return 'or_ov_13000->0 oaDir_normU_8500->0 panel_cu_parity=exact';
});

// ==================== T1.3 ====================
check('T1.3', 'Positive preservation controls: Anthropic genuine cache_write (incl xw===xr) & OpenRouter paid non-overlapping cache_write', () => {
  const panelCu = loadPanelTokensCu(candWf);

  // Anthropic direct via Extract (even when xw === xr = 3000) + via Lazy Accept (__normU)
  const anthOrPaid = {
    id: 'or-anth',
    model: 'anthropic/claude-opus-4',
    usage: {
      prompt_tokens: 10000,
      completion_tokens: 600,
      total_tokens: 10600,
      cost: 0.05,
      prompt_tokens_details: { cached_tokens: 2000, cache_write_tokens: 3500 } // non-overlapping: 10000 - 2000 - 3500 >= 0 & 3500 !== 2000
    }
  };
  const cuPaid = panelCu('Lazy Accept SJ Call', 0, anthOrPaid);
  assert.strictEqual(cuPaid.w5, 3500);
  assert(!cuPaid.ov);

  const presNodes = {
    'D1 Extract': {
      isExecuted: true,
      items: [{
        json: {
          fam: 'anthropic',
          model: 'claude-sonnet-4',
          usage: {
            input_tokens: 1000 + 3000 + 3000,
            output_tokens: 400,
            cache_creation_input_tokens: 3000, // equals cache_read, MUST still preserve for Anthropic!
            cache_read_input_tokens: 3000,
            input_uncached_tokens: 1000
          }
        }
      }]
    },
    'Lazy Accept SJ Call': { isExecuted: true, items: [{ json: anthOrPaid }] }
  };
  const aPres = runRealBuildSaveBody(candWf, presNodes);
  assert.strictEqual(aPres.cache_write_tokens, 6500);
  assert.strictEqual(aPres.cache_read_tokens, 5000);
  assert.strictEqual(aPres.input_tokens, 17000);
  assert.strictEqual(aPres.output_tokens, 1000);
  return 'anthropic_xw_eq_xr=3000_preserved openrouter_paid_cw=3500_preserved total_tcw=6500';
});

const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
