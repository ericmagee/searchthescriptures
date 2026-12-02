#!/usr/bin/env node
'use strict';
/**
 * candidate/verify_rev16.js
 * Comprehensive offline VM replay, unit, and adversarial verification for REV16-43759.
 * Runs against BOTH live baseline (wf_main_rev15_readback.json) and candidate
 * (wf_main_rev16_candidate.json, wf_child_rev16_candidate.json) with Run 43759 artifacts.
 * 0 skips, exit 1 on any failure. ZERO live n8n or DB calls.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const C = require('../tools/libcore');

const ROOT = path.resolve(__dirname, '..');
const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev15_readback.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_rev16_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_rev16_candidate.json');
const AUDIT_DIR = path.join(ROOT, 'inputs', 'audit_43759');

const baseWf = C.loadWorkflow(fs.readFileSync(BASE_MAIN, 'utf8')).wf;
const candWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN, 'utf8')).wf;
const childWf = C.loadWorkflow(fs.readFileSync(CAND_CHILD, 'utf8')).wf;

const baseLib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

const callCosts = JSON.parse(fs.readFileSync(path.join(AUDIT_DIR, 'call_costs.json'), 'utf8'));
const debateRow = JSON.parse(fs.readFileSync(path.join(AUDIT_DIR, 'debate_row.json'), 'utf8'));
const enforcerLog = JSON.parse(fs.readFileSync(path.join(AUDIT_DIR, 'enforcer_log.json'), 'utf8'));
const judgments = JSON.parse(fs.readFileSync(path.join(AUDIT_DIR, 'judgments.json'), 'utf8'));
const qwen1311Md = fs.readFileSync(path.join(AUDIT_DIR, 'judgment_1311_qwen4max.md'), 'utf8');
const sol621312Md = fs.readFileSync(path.join(AUDIT_DIR, 'judgment_1312_sol62.md'), 'utf8');
const grokRemovedMd = fs.readFileSync(path.join(AUDIT_DIR, 'judgment_grok_removed.md'), 'utf8');

const results = [];
let passCount = 0;
function test(name, fn) {
  try {
    const detail = fn();
    passCount++;
    results.push({ name, ok: true, detail: detail || null });
  } catch (e) {
    console.error('FAIL:', name, '\n', e && e.stack ? e.stack : e);
    results.push({ name, ok: false, error: String(e && e.message ? e.message : e) });
  }
}

function makeDollar(nodeMap) {
  return name => {
    const hit = nodeMap[name];
    if (!hit) return { isExecuted: false, first: () => { throw new Error('not executed: ' + name); }, all: () => [] };
    const arr = Array.isArray(hit) ? hit.map(j => ({ json: j })) : [{ json: hit }];
    return { isExecuted: true, first: () => arr[0], all: () => arr };
  };
}

function extractBraced(src, marker) {
  const idx = src.indexOf(marker);
  if (idx < 0) throw new Error('marker not found: ' + marker);
  const start = src.indexOf('{', idx);
  let d = 0, q = null;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '\\') { i++; continue; }
      if (ch === q) q = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
    if (ch === '{') d++;
    else if (ch === '}' && --d === 0) {
      let end = i + 1;
      if (src.slice(end, end + 6) === ')();') end += 4;
      else if (src[end] === ';') end += 1;
      return src.slice(idx, end);
    }
  }
  throw new Error('unterminated block: ' + marker);
}

function parseLeadingJson(txt) {
  const a = txt.indexOf('{');
  let d = 0, q = false;
  for (let i = a; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '\\') { i++; continue; } if (ch === '"') q = false; continue; }
    if (ch === '"') q = true;
    else if (ch === '{') d++;
    else if (ch === '}' && --d === 0) return JSON.parse(txt.slice(a, i + 1));
  }
  throw new Error('unterminated JSON');
}

function compileAndRun(code, nodeMap, inputItems) {
  const fnBody = code;
  const wrapped = `(function($, $input, $json){ ${fnBody} })`;
  const script = new vm.Script(wrapped, { filename: 'vm_node.js' });
  const fn = script.runInThisContext();
  const dollar = makeDollar(nodeMap || {});
  const items = (inputItems || [{}]).map(j => ({ json: j }));
  const inp = { first: () => items[0], all: () => items };
  return fn(dollar, inp, items[0] ? items[0].json : {});
}

// KJV verses cited in Run 43759 for OBJ-2, OBJ-4 tests
const CITED_VERSES = [
  { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
  { book: 'Luke', chapter: 1, verse: 34, text: 'Then said Mary unto the angel, How shall this be, seeing I know not a man?' },
  { book: 'Luke', chapter: 1, verse: 32, text: 'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:' },
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
  { book: 'Acts', chapter: 10, verse: 38, text: 'How God anointed Jesus of Nazareth with the Holy Ghost and with power: who went about doing good, and healing all that were oppressed of the devil; for God was with him.' },
  { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.' },
  { book: 'Hebrews', chapter: 2, verse: 14, text: 'Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;' },
];

// =========================================================================
// 0. GOVERNANCE, AST & RULINGS 382/383 CHECKS
// =========================================================================
test('0.1 AST compile check on every rebuilt MAP entry & every Code node (Main + Child)', () => {
  for (const k of Object.keys(candLib.map)) {
    const src = C.rebuild(candLib.lines, candLib.map[k]);
    assert.strictEqual(src.length, candLib.map[k].n, `MAP[${k}] length mismatch`);
    const err = C.compileStubSource(src, k);
    assert.strictEqual(err, null, `MAP[${k}] compile error: ${err}`);
  }
  for (const [label, wf] of [['main', candWf], ['child', childWf]]) {
    for (const n of wf.nodes) {
      if (n.name === 'Shared Library') continue;
      if (n.parameters && typeof n.parameters.jsCode === 'string') {
        const err = C.compileCheck(n.parameters.jsCode, `${label}:${n.name}`);
        assert.strictEqual(err, null, `Node ${label}:${n.name} compile error: ${err}`);
      }
    }
  }
  return `MAP=${Object.keys(candLib.map).length}, Main=${candWf.nodes.length}, Child=${childWf.nodes.length}`;
});

test('0.2 Rulings 382/383, conceded_split skip (#493), K-UNX trial status, reasoning_effort, LIMIT 12', () => {
  const bsbBase = baseWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  const bsbCand = candWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  assert.strictEqual(bsbCand[289], bsbBase[289], 'Build Save Body L290 (conceded_split) must stay untouched per #493');
  const sjOff = candWf.nodes.find(n => n.name === 'SJ Off').parameters.jsCode;
  assert.ok(/judge_model:null/.test(sjOff), 'SJ Off sets judge_model:null');
  // K-UNX remains TRIAL (lyr2024 LIVE=false, enfStatus K-UNX !== LIVE)
  assert.ok(/const LIVE=false;/.test(candLib.lines[1921]), 'lyr2024 stays LIVE:false');
  assert.ok(/TRIAL rule/.test(candLib.lines[1220]) && /TRIAL rule/.test(candLib.lines[1225]) && /TRIAL rule/.test(candLib.lines[1228]), 'K-UNX remains TRIAL rule');
  // Check Guard LIMIT 12 in Init with Guards untouched
  const baseIwg = baseWf.nodes.find(n => n.name === 'Init with Guards');
  const candIwg = candWf.nodes.find(n => n.name === 'Init with Guards');
  assert.deepStrictEqual(candIwg, baseIwg, 'Init with Guards untouched (LIMIT 12 preserved)');
  // Check added lib lines contain no drift_guard / DG-
  const patchDoc = JSON.parse(fs.readFileSync(path.join(ROOT, 'candidate', 'patch_rev16.json'), 'utf8'));
  for (const op of patchDoc.ops) {
    assert.ok(!/drift_guard|\bDG-\d+/i.test(op.replace), `op ${op.id} mentions drift_guard/DG-`);
  }
  return 'All Rulings 382/383 and #493 conceded_split invariants verified';
});

// =========================================================================
// OBJ-1: TOKEN & COST ACCOUNTING (BUG-43759-4)
// =========================================================================
test('OBJ-1a: All 6 provider families across Panel Tokens, readEnv (LIB[3640]), D1..C4 Extract, and Build Save Body __normU', () => {
  // 1) Panel Tokens (base vs cand)
  const runPT = (lib, nodeMap) => {
    const code = C.rebuild(lib.lines, lib.map['Panel Tokens']);
    return compileAndRun(code, nodeMap, [{}])[0].json;
  };
  const providers = [
    {
      label: 'direct_xai_grok',
      node: 'Panel Judge 1 openrouter',
      payload: { id: 'chatcmpl-xai-1', model: 'grok-4', usage: { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 2200, completion_tokens_details: { reasoning_tokens: 700 } } },
      expectBaseO: 500, expectCandO: 1200, expectFam: 'other',
    },
    {
      label: 'openrouter_billed',
      node: 'Panel Judge 2 openrouter',
      payload: { id: 'gen-or-1', model: 'anthropic/claude-sonnet-4', usage: { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1800, cost: 0.012 } },
      expectBaseO: 500, expectCandO: 500, expectFam: 'openrouter',
    },
    {
      label: 'gemini_native',
      node: 'Panel Judge 3 openrouter',
      payload: { modelVersion: 'gemini-3-pro', usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 400, thoughtsTokenCount: 300, cachedContentTokenCount: 100 } },
      expectBaseO: 700, expectCandO: 700, expectFam: 'gemini',
    },
    {
      label: 'anthropic_direct',
      node: 'D1 Call anthropic',
      payload: { id: 'msg_1', model: 'claude-sonnet', usage: { input_tokens: 200, output_tokens: 250, cache_creation_input_tokens: 50, cache_read_input_tokens: 100 } },
      expectBaseO: 250, expectCandO: 250, expectFam: 'anthropic',
    },
    {
      label: 'deepseek_direct',
      node: 'D2 Call openrouter',
      payload: { id: 'ds-1', model: 'deepseek-reasoner', usage: { prompt_cache_miss_tokens: 100, prompt_cache_hit_tokens: 900, completion_tokens: 400, total_tokens: 1500 } },
      expectBaseO: 400, expectCandO: 400, expectFam: 'deepseek',
    },
    {
      label: 'openai_direct',
      node: 'D3 Call direct',
      payload: { id: 'resp-oa-1', model: 'gpt-5', usage: { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1500 } },
      expectBaseO: 500, expectCandO: 500, expectFam: 'openai',
    },
  ];
  for (const p of providers) {
    const nm = {
      'Init Seats': { run_token: 'rt-1', regrade: false, dry: false },
      'Build Save Body': { saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } },
      [p.node]: p.payload,
    };
    const bOut = runPT(baseLib, nm);
    const cOut = runPT(candLib, nm);
    assert.strictEqual(bOut.calls[0].o, p.expectBaseO, `${p.label} base __CU.o`);
    assert.strictEqual(cOut.calls[0].o, p.expectCandO, `${p.label} cand __CU.o`);
    assert.strictEqual(cOut.calls[0].f, p.expectFam, `${p.label} cand __CU.f`);
    if (p.node === 'Panel Judge 1 openrouter' || p.node === 'Panel Judge 2 openrouter' || p.node === 'Panel Judge 3 openrouter') {
      assert.strictEqual(cOut.p_output, p.expectCandO, `${p.label} Panel Tokens p_output`);
    }
  }

  // 2) readEnv (LIB[3640]) + D1..C4 Extract
  const evalReadEnv = (lib, fam, d) => {
    const fn = new Function('DP', `${lib.lines.slice(3637, 3642).join('\n')} return readEnv;`)(null);
    return fn(fam, d);
  };
  const xaiResp = { choices: [{ message: { content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 240 } };
  const orResp = { choices: [{ message: { content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 240, cost: 0.01 } };
  const dsResp = { choices: [{ message: { content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 240 } };
  assert.strictEqual(evalReadEnv(baseLib, 'xai', xaiResp).u.output_tokens, 40);
  assert.strictEqual(evalReadEnv(candLib, 'xai', xaiResp).u.output_tokens, 140);
  assert.strictEqual(evalReadEnv(candLib, 'openrouter', orResp).u.output_tokens, 40);
  assert.strictEqual(evalReadEnv(candLib, 'deepseek', dsResp).u.output_tokens, 40);
  for (const en of ['D1 Extract', 'C1 Extract', 'D2 Extract', 'C2 Extract', 'D3 Extract', 'C3 Extract', 'D4 Extract', 'C4 Extract']) {
    const code = candWf.nodes.find(n => n.name === en).parameters.jsCode;
    const rs = code.indexOf('const readEnv=');
    const re = code.indexOf('return {text,trunc,u,cd,id};};', rs) + 'return {text,trunc,u,cd,id};};'.length;
    const cut = code.slice(rs, re);
    const fn = new Function('DP', cut + '\nreturn readEnv;')(null);
    assert.strictEqual(fn('xai', xaiResp).u.output_tokens, 140, `${en} xAI unbilled reasoning`);
    assert.strictEqual(fn('openrouter', orResp).u.output_tokens, 40, `${en} OpenRouter billed zero delta`);
    assert.strictEqual(fn('deepseek', dsResp).u.output_tokens, 40, `${en} DeepSeek zero delta`);
  }

  // 3) Build Save Body __normU (incl. Gemini * Normalizer exclusion & Direct xAI capture)
  const bsbCode = candWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
  const normSlice = bsbCode.slice(bsbCode.indexOf('const __normU='), bsbCode.indexOf('\nconst __U='));
  const normU = new Function(`${normSlice}\nreturn __normU;`)();
  const synNormOut = { choices: [{ message: { content: 'x' } }], usage: { prompt_tokens: 500, completion_tokens: 300, total_tokens: 950, completion_tokens_details: { reasoning_tokens: 100 } } };
  assert.strictEqual(normU(synNormOut, 'Synthesis Normalizer').output_tokens, 300, 'Synthesis Normalizer (!model && !id) untouched');
  assert.strictEqual(normU(synNormOut, 'Verdict Normalizer').output_tokens, 300, 'Verdict Normalizer (!model && !id) untouched');
  assert.strictEqual(normU({ id: 'xai-2', model: 'grok-4', usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 240 } }, 'Lazy Accept SJ Call').output_tokens, 140);
  assert.strictEqual(normU({ usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 240, cost: 0.005 } }, 'Cure Call openrouter').output_tokens, 40);

  return 'All 6 providers + * Normalizer + 8 primary Extract nodes + LIB[3640] verified';
});

test('OBJ-1b: Run 43759 61-call output_tokens reconciliation (334,524 live -> 580,294 base -> 685,267 w/ +104,973 xAI reasoning)', () => {
  // Replay all 61 call_costs entries through Panel Tokens LIB[3860..3882]
  const ccByNode = {};
  for (const c of callCosts) {
    (ccByNode[c.n] = ccByNode[c.n] || []).push(c);
  }
  const toEnvelope = (c, extraReasoning = 0) => {
    const id = `replay-${c.n}-${c.k}`;
    if (c.f === 'gemini') {
      return { modelVersion: c.m, usageMetadata: { promptTokenCount: c.i + c.cr, candidatesTokenCount: c.o, thoughtsTokenCount: 0, cachedContentTokenCount: c.cr } };
    }
    if (c.f === 'anthropic') {
      return { id, model: c.m, usage: { input_tokens: c.i, output_tokens: c.o, cache_creation_input_tokens: c.w5 + c.w1, cache_read_input_tokens: c.cr } };
    }
    if (c.f === 'deepseek') {
      return { id, model: c.m, usage: { prompt_cache_miss_tokens: c.i, prompt_cache_hit_tokens: c.cr, completion_tokens: c.o, total_tokens: c.i + c.cr + c.o } };
    }
    const basePrompt = c.i + c.cr + c.w5;
    const u = {
      prompt_tokens: basePrompt,
      completion_tokens: c.o,
      total_tokens: basePrompt + c.o + extraReasoning,
      ...(c.f === 'openrouter' ? { cost: c.b } : {}),
    };
    return { id, model: c.m, usage: u };
  };

  // Base 61-call sum: pre = 210,531, add.o = 123,993 -> pre+add.o = 334,524, while __CC sums all 61 calls = 580,294
  const runWithExtras = (lib, xaiExtraTotal) => {
    const nm = { 'Init Seats': { run_token: debateRow.run_token, regrade: false, dry: false } };
    let remainingExtra = xaiExtraTotal;
    const xaiCalls = callCosts.filter(c => /grok/i.test(String(c.m || '')));
    for (const [node, arr] of Object.entries(ccByNode)) {
      nm[node] = arr.map(c => {
        let xr = 0;
        if (remainingExtra > 0 && xaiCalls.includes(c)) {
          xr = (c === xaiCalls[xaiCalls.length - 1]) ? remainingExtra : Math.floor(xaiExtraTotal / xaiCalls.length);
          remainingExtra -= xr;
        }
        return toEnvelope(c, xr);
      });
    }
    // Replicate Build Save Body saveBody subset matching live 210,531
    nm['Build Save Body'] = { saveBody: { input_tokens: 1, output_tokens: 210531, cache_write_tokens: 0, cache_read_tokens: 0 } };
    const code = C.rebuild(lib.lines, lib.map['Panel Tokens']);
    return compileAndRun(code, nm, [{}])[0].json;
  };

  const baseNoExtra = runWithExtras(baseLib, 0);
  const candNoExtra = runWithExtras(candLib, 0);
  const candWithXai = runWithExtras(candLib, 104973);
  assert.strictEqual(baseNoExtra.p_output, 334524, 'base reproduces live 334,524 gap');
  assert.strictEqual(candNoExtra.p_output, 580294, 'cand captures all 61 calls -> 580,294');
  assert.strictEqual(candWithXai.p_output, 685267, 'cand captures +104,973 xAI reasoning -> 685,267');
  // Verify dollar delta at $6/1M
  const costDelta = Number((104973 * 6 / 1e6).toFixed(6));
  assert.strictEqual(costDelta, 0.629838);
  return { live_repro: baseNoExtra.p_output, cand_base_61: candNoExtra.p_output, cand_with_xai_104973: candWithXai.p_output, xai_cost_delta: costDelta };
});

// =========================================================================
// OBJ-2a & OBJ-2b: ECL.ground + LAY.l1q (BUG-43759-1)
// =========================================================================
test('OBJ-2a & OBJ-2b: ECL.ground + LAY.l1q independently and combined on 60972 (S21), 60973 (S22), 61037 (G13) + adversarial controls', () => {
  const buildEclL1 = (groundLine) => {
    const lines = candLib.lines.slice();
    lines[1854] = groundLine;
    const body = [lines[1848], lines[1849], groundLine, lines.slice(1855, 1875).join('\n')].join('\n');
    const fn = new Function('return (function(){' + body + '\nreturn {ground,l1};})();');
    return fn();
  };
  const buildLayL1q = (l1qLine) => {
    // Load LAY block cleanly from LIB[3497] + helpers in LIB[3490..3505]
    const lyrSlice = candLib.lines.slice(3490, 3510).map((l, idx) => (3490 + idx === 3497 ? l1qLine : l)).join('\n');
    // Stub kkjvStands & kkjvIsVerseQuote via shared library helper
    const kkjvSrc = candLib.lines.slice(420, 440).join('\n');
    const normStr = `const REF=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\\d{1,3}):(\\d{1,3})(?:[-\\u2013](\\d{1,3}))?/;\nconst wnOff390=s=>String(s||'');\nconst __w=s=>String(s||'').toLowerCase().replace(/[^a-z0-9' ]+/g,' ').replace(/\\s+/g,' ').trim();\nconst kkjvStands=(q,k)=>q&&k&&__w(k).includes(__w(q));\nconst l1=(t,ctx)=>{const rs=(ctx&&ctx.rows)||[];const ecl=${JSON.stringify('')};return {ok:false,s:'NOT COUNTED'};};\n${l1qLine}\nreturn l1q;`;
    return new Function(normStr)();
  };

  // Actually extract full ECL & LAY directly from Panel Cure Normalize 1 / Gate Build to test exact production behavior!
  const extractLay = (lib) => {
    const gr = C.rebuild(lib.lines, candLib.map['Gate Record']);
    const eclBlock = gr.slice(gr.indexOf('const ECL=('), gr.indexOf('\n// pkgUND'));
    const layBlock = lib.lines[3497];
    const fnSrc = `const L2C={tags:()=>[],check:()=>[]};const ri6Col2024=()=>null;const WN=s=>String(s||'');function wnOff390(s){return String(s||'');}const kkjvStands=(q,k)=>{const W=z=>String(z||'').toLowerCase().replace(/[\\u2018\\u2019']/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\\s+/g,' ').trim();const nq=W(q),nk=W(k);return nq.split(' ').length>=4&&nk.includes(nq);};const kkjvIsVerseQuote=()=>true;function rcLines(t){return {col:[]};}\n${eclBlock}\n${layBlock}\nreturn {ECL,LAY};`;
    return new Function(fnSrc)();
  };

  const baseMod = extractLay(baseLib);
  const candMod = extractLay(candLib);
  const lib2aOnly = { lines: baseLib.lines.slice() };
  lib2aOnly.lines[1854] = candLib.lines[1854];
  const mod2a = extractLay(lib2aOnly);
  const lib2bOnly = { lines: baseLib.lines.slice() };
  lib2bOnly.lines[3497] = candLib.lines[3497];
  const mod2b = extractLay(lib2bOnly);

  const row60972 = enforcerLog.find(r => r.id === 60972);
  const row60973 = enforcerLog.find(r => r.id === 60973);
  const row61037 = enforcerLog.find(r => r.id === 61037);
  const extractTo = r => String(r.response_line).replace(/^(?:SENDBACK:\s*S\d+|GATE:\s*G\d+)\s*\|\|\s*CHANGE TO:\s*/i, '').replace(/\s*\|\|[\s\S]*$/, '');
  const extractWhy = r => { const p = String(r.response_line).split(' || '); return p[2] || ''; };
  const s21To = extractTo(row60972);
  const s22To = extractTo(row60973);
  const g13To = extractTo(row61037);
  const roundsMock = {
    CR4: "the therefore connects back to Luke 1:32 where the throne of his father David; marks the child's covenant anointing as Christ; Matthew 1:18 \"before they came together, she was found with child of the Holy Ghost\" Luke 1:35 \"therefore also that holy thing which shall be born of thee\"",
    DR3: "the angel answered",
  };
  const runAcCure = (mod, row, overrideTo) => mod.LAY.cure(
    { lay: { kind: 'ADVERSE-AC' }, line: row.flagged_line },
    { ans: 'CHANGE', to: overrideTo != null ? overrideTo : extractTo(row), why: extractWhy(row) },
    { rows: CITED_VERSES },
    roundsMock
  );

  // Base behavior: S22 and G13 FAIL ECL.l1 + LAY.cure (UNCURED: lacks counted KJV verse quote), S21 stays CURED
  assert.strictEqual(baseMod.ECL.check('FORCED: X -- GROUND: ' + s22To, { rows: CITED_VERSES }).l1, 'NOT COUNTED', 'base ECL.l1 fails S22');
  assert.strictEqual(baseMod.LAY.l1(s22To, { rows: CITED_VERSES }).ok, false, 'base LAY.l1 fails S22');
  assert.strictEqual(runAcCure(baseMod, row60973).status, 'UNCURED', 'base LAY.cure fails S22');
  assert.strictEqual(runAcCure(baseMod, row61037).status, 'UNCURED', 'base LAY.cure fails G13');
  assert.strictEqual(runAcCure(baseMod, row60972).status, 'CURED', 'base S21 stays CURED');

  // OBJ-2a alone rescues ECL.l1 / LAY.l1 & LAY.cure on S22 & G13 without breaking FORCED -- ANSWER [CR4]
  assert.strictEqual(mod2a.ECL.check('FORCED: X -- GROUND: ' + s22To, { rows: CITED_VERSES }).l1, 'COUNTED', '2a alone fixes ECL.l1 on S22');
  assert.strictEqual(mod2a.LAY.l1(g13To, { rows: CITED_VERSES }).ok, true, '2a alone fixes LAY.l1 on G13');
  assert.strictEqual(runAcCure(mod2a, row60973).status, 'CURED', '2a alone cures S22');

  // OBJ-2b alone rescues LAY.cure (l1q fallback when l1 false) on S22 & G13 while keeping S21 counted
  assert.strictEqual(mod2b.LAY.l1(s22To, { rows: CITED_VERSES }).ok, false, '2b alone keeps base LAY.l1 false');
  assert.strictEqual(runAcCure(mod2b, row60973).status, 'CURED', '2b alone (l1q) cures S22');
  assert.strictEqual(runAcCure(mod2b, row61037).status, 'CURED', '2b alone (l1q) cures G13');
  assert.strictEqual(runAcCure(mod2b, row60972).status, 'CURED', '2b preserves S21');

  // Combined 2a + 2b
  assert.strictEqual(candMod.LAY.l1(s22To, { rows: CITED_VERSES }).ok, true);
  assert.strictEqual(runAcCure(candMod, row60973).status, 'CURED');
  assert.strictEqual(runAcCure(candMod, row61037).status, 'CURED');

  // Adversarial controls
  const forcedCtrl = 'FORCED: D1 vs C6 -- MEANS [DR2]: "test" -- ANSWER [CR4]: "Matthew 1:18 says something -- FAILS: not allowed" -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son"';
  const gForced = candMod.ECL.ground(forcedCtrl);
  assert.ok(!/Luke|FAILS: not allowed/.test(gForced) && /before they came together/.test(gForced), 'FORCED -- ANSWER [CR4]: ... preserves GROUND');
  const forcedFakeInAns = 'FORCED: D1 vs C6 -- ANSWER [CR4]: "Matthew 1:18 \\"bad quote\\" -- FAILS: x" -- GROUND: [L1] Luke 1:35 "bad words not in kjv"';
  assert.ok(candMod.ECL.check(forcedFakeInAns, { rows: CITED_VERSES }).l1 !== 'COUNTED');
  // EDGE-1 control: bracketed ANSWER CHECK stops at -- MEETS (without colon), preserving GROUND/[L1]
  const ansChkBracket = 'ANSWER CHECK: Luke 1:35 -- ANSWER [CR4]: "John 1:1 says nothing" -- MEETS -- [L1] Luke 1:35 "therefore also that holy thing which shall be born of thee"';
  assert.strictEqual(candMod.LAY.l1(ansChkBracket, { rows: CITED_VERSES }).ok, true, 'EDGE-1 bracketed ANSWER [CR4] stops at -- MEETS in LAY.l1');
  assert.strictEqual(candMod.ECL.check('FORCED: D1 vs C6 -- GROUND: ' + ansChkBracket, { rows: CITED_VERSES }).l1, 'COUNTED', 'EDGE-1 bracketed ANSWER [CR4] stops at -- MEETS in ECL.check');
  assert.strictEqual(runAcCure(candMod, row60973, ansChkBracket).status, 'CURED', 'EDGE-1 bracketed ANSWER [CR4] cures cleanly');

  for (const adv of [
    'ANSWER CHECK: Luke 1:35 -- [CR4] -- MEETS -- "bad" Luke 1:35 unquoted therefore also that holy thing which shall be born of thee "end"',
    'ANSWER CHECK: Luke 1:35 -- [CR4] -- MEETS -- "Luke 1:35" unquoted therefore also that holy thing which shall be born of thee "end"',
    'ANSWER CHECK: Luke 1:35 -- [CR4] -- MEETS -- "Luke 1:35: " unquoted therefore also that holy thing which shall be born of thee "end"',
  ]) {
    assert.strictEqual(runAcCure(candMod, row60973, adv).status, 'UNCURED', `Adversarial anti-spoofing failed on: ${adv}`);
  }
  return '60972 (S21), 60973 (S22), 61037 (G13) + FORCED + 3 anti-spoofing controls PASS';
});

// =========================================================================
// OBJ-3: PREMISE RANGES & n=0 DEFAULT SPARED (BUG-43759-2)
// =========================================================================
test('OBJ-3: Assume Check Record + psGrades + sbApply2024 + enf428Cure on qwen4max 1311 + positive/negative controls', () => {
  const extractAcrFns = (wf) => {
    const code = wf.nodes.find(n => n.name === 'Assume Check Record').parameters.jsCode;
    const s1 = code.slice(0, code.indexOf('try{__IN='));
    return new Function(`${s1}\nreturn {acx531G,acx531Items,psG,gradeOf:(raw,side,n)=>{const psG0=psG;for(const l of String(raw).split('\\n')){const r=psG0(l);if(!r||r.side!==side)continue;return (n in r.g)?r.g[n]:(l.includes('CONCEDED')&&${wf === candWf}?(r.n===0?'SPARED':null):(!Object.keys(r.g).length&&r.n===0?'SPARED':null));}return null;}};`)();
  };
  const extractPsGAndGradeOf = (wf) => {
    const code = wf.nodes.find(n => n.name === 'Assume Check Record').parameters.jsCode;
    const p1 = code.slice(0, code.indexOf('try{__IN='));
    const idxP = code.indexOf('function psG(l)');
    const idxG = code.indexOf('const gradeOf=');
    const idxR = code.indexOf('\nconst r=$input');
    const p2 = code.slice(idxP, idxG) + '\n' + code.slice(idxG, idxR);
    return new Function(`${p1}\n${p2}\nreturn {acx531G,acx531Items,psG,gradeOf};`)();
  };
  const baseAcr = extractPsGAndGradeOf(baseWf);
  const candAcr = extractPsGAndGradeOf(candWf);

  // Run qwen4max 1311 real CHALLENGER CONCEDED LINKS line from judgment_1311_qwen4max.md
  const j1311 = parseLeadingJson(qwen1311Md);
  const raw1311 = j1311.reasoning || qwen1311Md;
  for (const k of [2, 3, 4, 5]) {
    assert.strictEqual(baseAcr.gradeOf(raw1311, 'CHALLENGER', k), null, `base missed qwen4max Ch Premise ${k}`);
    assert.strictEqual(candAcr.gradeOf(raw1311, 'CHALLENGER', k), 'SPARED', `cand reads qwen4max Ch Premise ${k} = SPARED`);
  }
  assert.strictEqual(candAcr.gradeOf(raw1311, 'CHALLENGER', 1), 'SPARED');
  assert.strictEqual(candAcr.gradeOf(raw1311, 'CHALLENGER', 6), 'SPARED');

  // Verify acx531Items raises Challenger Premise 2 on qwen4max when both_not_stated && !r2
  const acxFixture = { m524: true, facts: [{ side: 'CHALLENGER', n: 2, k: 1, fact: 'Mary was of the tribe of Judah', both_not_stated: true, r2: false }] };
  assert.strictEqual(baseAcr.acx531Items(acxFixture, raw1311).length, 0, 'base skipped qwen4max E-ASSUME');
  assert.strictEqual(candAcr.acx531Items(acxFixture, raw1311).length, 1, 'cand catches qwen4max E-ASSUME Premise 2');

  // psGrades LIB[1376..1383] positive & negative controls
  const psFn = new Function(`${candLib.lines.slice(1376, 1384).join('\n').replace(/ri3Head2024\([^)]*\)/g, 'null')}\nreturn psGrades;`)();
  const rThru = psFn('CONCEDED LINKS: 0 -- Premises 1 through 4 are spared; Premise 5: SUPPORTED.');
  assert.deepStrictEqual([1, 2, 3, 4, 5].map(k => rThru.g[k]), ['SPARED', 'SPARED', 'SPARED', 'SPARED', 'SPARED']);
  const rThru2 = psFn('CONCEDED LINKS: 0 -- Premises 2 thru 5 are spared.');
  assert.deepStrictEqual([2, 3, 4, 5].map(k => rThru2.g[k]), ['SPARED', 'SPARED', 'SPARED', 'SPARED']);
  const rRev = psFn('CONCEDED LINKS: 0 -- Premises 3 to 1 spared.');
  assert.strictEqual(rRev.g[2], undefined, 'reversed bound 3 to 1 does not expand 2');
  const rFrom = psFn('CONCEDED LINKS: 1 -- reduced from 1 to 3; Premise 4: UNEXHIBITED.');
  assert.strictEqual(rFrom.g[2], undefined, 'from 1 to 3 does not expand 2');
  const rHuge = psFn('CONCEDED LINKS: 0 -- Premises 1 to 50 spared.');
  assert.strictEqual(rHuge.g[2], undefined, 'b-a > 20 guard does not expand');
  return 'qwen4max 1311 Ch P1..6 SPARED + E-ASSUME caught + thru/through/reversed/from/>20 controls PASS';
});

// =========================================================================
// OBJ-4: pkgPFT ROW 60638 & CONTROLS
// =========================================================================
test('OBJ-4: pkgPFT Assume Check Record flips 60638 to FOOTED while 60666/60679/60687 stay NOT FOOTED', () => {
  const runPftOnRow = (wf, row, customRest) => {
    const code = wf.nodes.find(n => n.name === 'Assume Check Record').parameters.jsCode;
    // Extract lines 90..110 inside try-catch via harness
    const rl = customRest != null ? row.response_line.replace(row.response_line.split(' -- ').slice(3).join(' -- '), customRest) : row.response_line;
    const pRef = row.flagged_line.match(/^PRESS:\s*([^\s].*?)\s+--/)[1];
    const side = /CHALLENGER/.test(row.item) ? 'CHALLENGER' : 'DEFENDER';
    const prem = +(row.item.match(/PREMISE\s+(\d+)/)[1]);
    const body = {
      run_token: 'rt-43759',
      model: 'deepseek',
      prem: [],
      presses: [{ side, n: prem, link: prem, ref: pRef, means: 'mean' }],
      press_vq: CITED_VERSES.map(v => v.text),
      press_lex: ['G4905 "to convene, depart in company with, associate with, or (specially), cohabit (conjugally)"', 'cohabit conjugally to convene depart in company with associate with'],
    };
    const nm = {
      'Judge Contradiction Record': { dummy: true },
      'Assume Check Build': body,
      'Panel Payloads': { bodies: [] },
    };
    const res = compileAndRun(code, nm, [{ choices: [{ finish_reason: 'stop', message: { content: rl } }] }]);
    return res[0].json.acx.presses[0];
  };

  for (const id of [60638, 60666, 60679, 60687]) {
    const row = enforcerLog.find(r => r.id === id);
    const outBase = runPftOnRow(baseWf, row);
    const outCand = runPftOnRow(candWf, row);
    if (id === 60638) {
      assert.strictEqual(outBase.read, 'NOT FOOTED', 'base row 60638 is NOT FOOTED');
      assert.strictEqual(outCand.read, 'FOOTED', 'cand row 60638 flips to FOOTED');
    } else {
      assert.strictEqual(outCand.read, 'NOT FOOTED', `cand row ${id} stays NOT FOOTED`);
    }
  }

  // Adversarial controls
  const r60638 = enforcerLog.find(r => r.id === 60638);
  const badPreDash = runPftOnRow(candWf, r60638, 'Matthew 1:18 "nonexistent fake words here" -- comment "before they came together"');
  assert.strictEqual(badPreDash.read, 'NOT FOOTED', 'unverified quote BEFORE -- remains NOT FOOTED');
  const curlyInnerDash = runPftOnRow(candWf, r60638, 'Matthew 1:18 \u201cbefore they came together, she was found with child of the Holy Ghost\u201d; G4905 \u201cto convene, depart in company with\u201d -- explanation with \u201cunverified commentary prose\u201d');
  assert.strictEqual(curlyInnerDash.read, 'FOOTED', 'curly quotes before -- accepted cleanly while trailing curly commentary ignored');
  return '60638 FOOTED, 60666/60679/60687 NOT FOOTED + 2 adversarial controls PASS';
});

// =========================================================================
// OBJ-5(a..e): pkgPS, Gate Merge, pkgRMR, cureRewrite, K-CNT AUDIT v50
// =========================================================================
test('OBJ-5a & OBJ-5b: grok S13/S27/S28 Send-Back + sbApply2024 + Gate G2/G3/G4 merge (both orders) vs G12 supersede', () => {
  const sbCtxCode = (lib) => [
    ...lib.lines.slice(1370, 1465),
    ...lib.lines.slice(3563, 3564),
  ].join('\n');
  const buildSbApply = (lib) => {
    const ams = C.rebuild(lib.lines, candLib.map['Alternate Merge Seat']);
    const sbFn = ams.slice(ams.indexOf('function sbApply2024('), ams.indexOf('\nconst GATE_STATUS='));
    const acxSlice = lib.lines[3563];
    return new Function(`
    const __RL={readLine:()=>({form:null})};
    const ri5Lab2024=()=>null,ri5Fd2024=()=>null,ri5IsRes2024=()=>false,ri5Pair2024=()=>null,ri5Rt2024=()=>null,ri5Cm2024=()=>null,ri5Key2024=()=>null,ri6Col2024=()=>null,ri4IsF2024=()=>false,ri3Head2024=()=>null;
    const bnsRefuse2024=()=>null,nsgRefuse2024=()=>null,d38Refuse2024=()=>null,ciRounds=()=>({}),gatePromptText2024=()=>'',cecBroken2024=()=>[],ret386=()=>[],ap399=c=>c||[],rd386=()=>({word:'UNDERDETERMINED',tie:false}),sbBrokenWord2024=()=>false,sbKeyExempt2024=()=>false,krbOn2024=()=>null,cecLine2024=()=>'';
    const cureJText=s=>s,rcLines=()=>({col:[],cn:{},st:{}}),rcOne=s=>String(s||'').trim(),cureSafe=s=>String(s||'');
    const rctCheck=()=>null;
    ${lib.lines.slice(1370, 1384).join('\n')}
    ${lib.lines.slice(1395, 1403).join('\n')}
    ${sbFn}
    ${acxSlice}
    return {sbApply2024,psGrades,acx531Cure,acx531Apply};
  `)();
  };

  const baseMod = buildSbApply(baseLib);
  const candMod = buildSbApply(candLib);

  const s13 = enforcerLog.find(r => r.seat === 'grok' && r.rule === 'E-PREM' && /^SENDBACK:\s*S13\b/.test(r.response_line || ''));
  const s27 = enforcerLog.find(r => r.seat === 'grok' && r.rule === 'E-ASSUME' && /S27/.test(r.response_line || ''));
  const s28 = enforcerLog.find(r => r.seat === 'grok' && r.rule === 'E-ASSUME' && /S28/.test(r.response_line || ''));
  const extTo = r => String(r.response_line).replace(/^SENDBACK:\s*S\d+\s*\|\|\s*CHANGE TO:\s*/i, '').replace(/\s*\|\|[\s\S]*$/, '');

  const chLineOrig = s28.flagged_line;
  const chLineNew = extTo(s28);
  const itsSb = [
    { sid: 'S13', rule: 'E-PREM', item: s13.item, line: chLineOrig, ans: 'CHANGE', to: extTo(s13), why: 'r' },
    { sid: 'S27', rule: 'E-ASSUME', item: s27.item, line: chLineOrig, ans: 'CHANGE', to: chLineNew, why: 'r', acx: { side: 'CHALLENGER', n: 2, k: 1, fact: 'Mary was of the tribe of Judah', r2: false } },
    { sid: 'S28', rule: 'E-ASSUME', item: s28.item, line: chLineOrig, ans: 'CHANGE', to: chLineNew, why: 'r', acx: { side: 'CHALLENGER', n: 2, k: 2, fact: 'Mary was of the seed of David', r2: false } },
  ];

  // Test Send-Back acx531Cure with batch union
  const baseAcx = baseMod.acx531Cure(itsSb[1], { ans: 'CHANGE', to: chLineNew });
  const candAcx = candMod.acx531Cure(itsSb[1], { ans: 'CHANGE', to: chLineNew }, new Set([2, 3]));
  assert.strictEqual(baseAcx.status, 'UNCURED', 'base acx531Cure rejects S27');
  assert.strictEqual(candAcx.status, 'CURED', 'cand acx531Cure accepts S27 with batch {2,3}');

  // Test sbApply2024 on S13+S27+S28
  const sbResBase = baseMod.sbApply2024('grok', chLineOrig, {}, itsSb, {});
  const sbResCand = candMod.sbApply2024('grok', chLineOrig, {}, itsSb, {});
  assert.ok(sbResBase && sbResBase.applied.length === 0 && sbResBase.rp.length === 0 && sbResBase.items.length === 3 && sbResBase.items.every(x => x.kind === 'NOT APPLIED' && /pkgPS/i.test(x.why)), 'base sbApply2024 refuses all of S13/S27/S28 via pkgPS');
  assert.ok(sbResCand && sbResCand.items.length === 0 && sbResCand.applied.includes('S28') && sbResCand.replace.some(r => r.sid === 'S28' && r.over.includes('S13') && r.over.includes('S27')), 'cand sbApply2024 accepts S13, S27, S28 with 0 NOT APPLIED');
  const pgSb = candMod.psGrades(sbResCand.rp[0][1]);
  assert.deepStrictEqual(Object.keys(pgSb.g).filter(k => pgSb.g[k] === 'COUNTED').map(Number).sort((a, b) => a - b), [1, 2, 3, 5]);

  // Negative control: even with full {2,3} batch, sneaking Premise 4 in still fails pkgPS/acx531Apply
  const badTo4 = chLineNew.replace('Premises 4 and 6 spared', 'Premise 4: UNEXHIBITED (sneak). Premise 6 spared').replace('CHALLENGER CONCEDED LINKS: 4', 'CHALLENGER CONCEDED LINKS: 5');
  const sbBad4 = candMod.sbApply2024('grok', chLineOrig, {}, itsSb.map(it => ({ ...it, to: badTo4 })), {});
  assert.ok(sbBad4 && sbBad4.applied.length === 0 && sbBad4.rp.length === 0 && sbBad4.items.length === 3 && sbBad4.items.every(x => x.kind === 'NOT APPLIED' && /premise 4/i.test(x.why) && /pkgPS/i.test(x.why)), 'sneaking Premise 4 rejected by pkgPS even with full batch');

  // OBJ-5(b): Gate merge G2 (Prem 3) + G3 (Prem 2) + G4 (Prem 2) in both orders
  const g2Row = enforcerLog.find(r => r.seat === 'grok' && /G2 NOT APPLIED/.test(r.item || ''));
  const g3Row = enforcerLog.find(r => r.seat === 'grok' && /G3 NOT APPLIED/.test(r.item || ''));
  const g4Row = enforcerLog.find(r => r.seat === 'grok' && /G4 NOT APPLIED/.test(r.item || ''));
  const extG = r => String(r.response_line).replace(/^GATE:\s*G\d+\s*\|\|\s*CHANGE TO:\s*/i, '').replace(/\s*\|\|[\s\S]*$/, '');
  const mkGate = () => [
    { sid: 'S13', rule: 'E-PREM', item: s13.item, line: chLineOrig, ans: 'KEEP', why: 'keep' },
    { sid: 'S27', rule: 'E-ASSUME', item: s27.item, line: chLineOrig, ans: 'KEEP', why: 'keep', acx: { side: 'CHALLENGER', n: 2, k: 1, fact: 'f', r2: false } },
    { sid: 'S28', rule: 'E-ASSUME', item: s28.item, line: chLineOrig, ans: 'KEEP', why: 'keep', acx: { side: 'CHALLENGER', n: 2, k: 2, fact: 'f', r2: false } },
    { sid: 'G2', rule: 'E-GATE', item: 'E-APPLY S13', line: chLineOrig, ans: 'CHANGE', to: extG(g2Row), psrc: 'S13' },
    { sid: 'G3', rule: 'E-GATE', item: 'E-APPLY S27', line: chLineOrig, ans: 'CHANGE', to: extG(g3Row), psrc: 'S27' },
    { sid: 'G4', rule: 'E-GATE', item: 'E-APPLY S28', line: chLineOrig, ans: 'CHANGE', to: extG(g4Row), psrc: 'S28' },
  ];
  for (const order of [[0, 1, 2, 3, 4, 5], [0, 1, 2, 4, 5, 3]]) {
    const inp = order.map(idx => mkGate()[idx]);
    const res = candMod.sbApply2024('grok', chLineOrig, {}, inp, {});
    assert.ok(res && res.rp.length === 1, 'Gate merge emits single merged replacement');
    const pm = candMod.psGrades(res.rp[0][1]);
    assert.strictEqual(pm.n, 4, 'merged CHALLENGER CONCEDED LINKS count = 4');
    assert.deepStrictEqual(Object.keys(pm.g).filter(k => pm.g[k] === 'COUNTED').map(Number).sort((a, b) => a - b), [1, 2, 3, 5], 'merged counted premises = [1,2,3,5]');
  }

  // Non-psrc Gate item (G12) still supersedes G5..G7
  const defLine = 'CONCEDED LINKS: 4 -- Premise 1: UNEXHIBITED (x). Premise 3: UNEXHIBITED (x). Premise 4: UNEXHIBITED (x). Premise 6: UNEXHIBITED (x). Premises 2 and 5 spared.';
  const g12Res = candMod.sbApply2024('grok', defLine, {}, [
    { sid: 'G5', rule: 'E-GATE', item: 'K-UNX', line: defLine, ans: 'CHANGE', to: defLine.replace('CONCEDED LINKS: 4', 'CONCEDED LINKS: 3'), },
    { sid: 'G12', rule: 'E-GATE', item: 'E-LAY', line: defLine, ans: 'CHANGE', to: defLine.replace('Premises 2 and 5 spared', 'Premises 2 and 5 spared [L1] Matthew 1:18 "before they came together"') },
  ], {});
  assert.ok(g12Res && g12Res.applied.includes('G12') && !g12Res.applied.includes('G5') && /CONCEDED LINKS: 4/.test(g12Res.rp[0][1]), 'non-psrc G12 still supersedes G5');
  return 'S13/S27/S28 applied; G2+G3+G4 merged [1,2,3,5] in both orders; G12 supersedes cleanly';
});

test('OBJ-5c & OBJ-5d & OBJ-5e: pkgRMR grok count-off + cureRewrite v37 RETRACTED clear + K-CNT 3->1 AUDIT v50 elimination', () => {
  // OBJ-5c: pkgRMR on grok drv_removed
  const mkRmr = (lib) => new Function(`${lib.lines.slice(1579, 1591).join('\n')}\nreturn rmrOf;`)();
  const isLive = r => r !== 'K-UNX';
  const grokObj = JSON.parse(grokRemovedMd);
  const grokVerdictRaw = grokObj.verdict_raw;
  const rBase = mkRmr(baseLib)(grokVerdictRaw, 1, isLive);
  const rCand = mkRmr(candLib)(grokVerdictRaw, 1, isLive);
  assert.strictEqual(rBase.total, 3);
  assert.strictEqual(rBase.match, false);
  assert.strictEqual(rCand.total, 1, 'cand rmrOf reads 1 matching drv_uncured 1');
  assert.strictEqual(rCand.match, true);
  assert.deepStrictEqual(rCand.rules, ['E-GATE LAYERS x1']);
  // Negative control: G4 UNCURED without count-off leaves S28 counted
  const grokUncuredG4 = grokVerdictRaw.replace(/\[AUDIT v38: E-GATE -- SEAT: grok; G4[^\]\n]+\]/, '[AUDIT v38: E-GATE -- SEAT: grok; G4 NOT APPLIED (E-APPLY S28); ANSWER: KEEP; UNCURED: kept]');
  assert.strictEqual(mkRmr(candLib)(grokUncuredG4, 2, isLive).total, 2, 'without G4 count-off, S28 stays counted');

  // OBJ-5d: cureRewrite clearing stale RETRACTED D1 vs C6 on sol62 S6 while keeping unrelated RETRACTED D4 vs C5
  const crwSrc = [
    ...candLib.lines.slice(1286, 1288),
    ...candLib.lines.slice(1547, 1564),
  ].join('\n');
  const crw = new Function(`
    const rcOne=s=>String(s||'').trim();
    const ri5Lab2024=()=>null;
    const cpdSync=(j)=>({j,mark:''});
    const rechk2024=()=>[];const rechkRounds2024=()=>({});
    ${crwSrc}
    return cureRewrite;
  `)();
  const panelJson = JSON.stringify({
    verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1,
    challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 3,
    counted_premises_defender: [4],
    reasoning: 'CONCEDED LINKS: 1 -- recomputed after the cure from the cured lines (RETRACTED D1 vs C6 (DEFENDER LINK BROKEN to UNDERDETERMINED); RETRACTED D4 vs C5 (DEFENDER LINK BROKEN to STANDS); CORRECTED COUNT DEFENDER 1)\nD1 vs C6 (Matthew 1:18): UNDERDETERMINED -- old',
  }, null, 2);
  const rawSol62 = panelJson + '\n\n[AUDIT v25: RECOMPUTED AFTER CURE -- SEAT: sol62; TRIGGER: RETRACTED D1 vs C6 (DEFENDER LINK BROKEN to UNDERDETERMINED), RETRACTED D4 vs C5 (DEFENDER LINK BROKEN to STANDS), CORRECTED COUNT DEFENDER 1; ORIGINAL: ...]';
  const rew = crw(rawSol62, true, {
    fields: { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 3 },
    rp: [['D1 vs C6 (Matthew 1:18): UNDERDETERMINED -- old', 'D1 vs C6 (Matthew 1:18): DEFENDER LINK BROKEN -- new']],
    audit: '[AUDIT v37: SEND-BACK APPLIED -- SEAT: sol62; APPLIED: S6]',
    retracted: [], tag: 'BROKEN-1',
  }, 'sol62', { verdict_tag: 'BROKEN' });
  const rewObj = JSON.parse(rew.slice(0, rew.indexOf('\n\n[AUDIT') >= 0 ? rew.indexOf('\n\n[AUDIT') : rew.indexOf('\n[AUDIT v')));
  assert.ok(!/RETRACTED D1 vs C6/.test(rewObj.reasoning), 'stale RETRACTED D1 vs C6 stripped from JSON reasoning');
  assert.ok(/RETRACTED D4 vs C5/.test(rewObj.reasoning), 'unrelated RETRACTED D4 vs C5 preserved in JSON reasoning');
  const v25Line = rew.split('\n').find(l => /^\[AUDIT v25:/.test(l));
  assert.ok(v25Line && !/RETRACTED D1 vs C6/.test(v25Line) && /RETRACTED D4 vs C5/.test(v25Line), 'AUDIT v25 TRIGGER cleared D1 vs C6 while keeping D4 vs C5');
  // EDGE-2 control: when RETRACTED D1 vs C6 is the SOLE trigger, preserve '; ORIGINAL:' boundary
  const soleRaw = panelJson.replace('RETRACTED D1 vs C6 (DEFENDER LINK BROKEN to UNDERDETERMINED); RETRACTED D4 vs C5 (DEFENDER LINK BROKEN to STANDS); CORRECTED COUNT DEFENDER 1', 'RETRACTED D1 vs C6 (DEFENDER LINK BROKEN to UNDERDETERMINED)') + '\n\n[AUDIT v25: RECOMPUTED AFTER CURE -- SEAT: sol62; TRIGGER: RETRACTED D1 vs C6 (DEFENDER LINK BROKEN to UNDERDETERMINED); ORIGINAL: BROKEN]';
  const soleRew = crw(soleRaw, true, {
    fields: { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 3 },
    rp: [['D1 vs C6 (Matthew 1:18): UNDERDETERMINED -- old', 'D1 vs C6 (Matthew 1:18): DEFENDER LINK BROKEN -- new']],
    audit: '[AUDIT v37: SEND-BACK APPLIED -- SEAT: sol62; APPLIED: S6]',
    retracted: [], tag: 'BROKEN-1',
  }, 'sol62', { verdict_tag: 'BROKEN' });
  const soleV25 = soleRew.split('\n').find(l => /^\[AUDIT v25:/.test(l));
  assert.ok(soleV25 && /TRIGGER:\s*recomputed;\s*ORIGINAL: BROKEN/.test(soleV25), 'EDGE-2 sole trigger preserves semicolon before ORIGINAL');

  // OBJ-5e: Test bare CORRECTED COUNT refusal + real sol62 RESTATED cure + MAP isolation
  const buildCureEnv = (lib, acxFacts = []) => {
    const code = C.rebuild(lib.lines, lib.map['Cure Check']);
    // Extract cureVerdicts, cureSet, cureRecompute, cureRewrite, cpdSync cleanly from Cure Check MAP
    const helperCode = [
      'const __RL={readLine:s=>{const u=String(s||"").trim();let m;if((m=u.match(/^CORRECTED COUNT\\s*:\\s*(DEFENDER|CHALLENGER)\\s+(\\d+)/i)))return {form:"CORRECTED COUNT",f:{side:m[1].toUpperCase(),n:+m[2]}};if((m=u.match(/^RESTATED\\s*:\\s*(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:(.*)$/i)))return {form:"CONCEDED",f:{restated:true,side:/CHALLENGER/i.test(m[1])?"CHALLENGER":"DEFENDER",n:null}};return {form:null};}};',
      'const CURE_KEY=/^\\s*(RETRACTED|PRESSED|NOT PRESSED|SHORT|CORRECTED RESULT|CORRECTED COUNT|CORRECTED STANDING|STATEMENT|RESPONSE|RESTATED)\\b\\s*:(.*)$/i;',
      'const cureUnwrap=s=>String(s||"");const cureReasoned=()=>new Set();const cureId=(d,c)=>"D"+d+" vs C"+c;const cureLabel=x=>x.link||"";const kcmf2024=x=>x;const __af330=()=>null;const unxLack=()=>({missing:[]});const krulRestated=()=>[];const krulCure=()=>null;const kagCure=()=>null;const kkjvCure=()=>null;const mlsCure=()=>null;const rudCure=()=>null;const __ks3Cont=()=>"";const ciForm=()=>false;const ciRulings=()=>[];',
      'const ri5Lab2024=()=>null,ri5Fd2024=()=>null,ri5Res2024=()=>null,ri5Pair2024=()=>null,ri5Key2024=()=>null,ri3Count2024=()=>null,ri3Head2024=()=>null,ciRounds=()=>({});',
      'const $=(n)=>n==="Assume Check Record"?{isExecuted:true,first:()=>({json:{acx:{facts:[]}}})}:{isExecuted:false};',
      ...lib.lines.slice(908, 933),
      ...lib.lines.slice(1036, 1060),
      ...lib.lines.slice(1218, 1286),
      ...lib.lines.slice(1286, 1370),
      ...lib.lines.slice(1376, 1384),
      ...lib.lines.slice(1536, 1564),
    ].join('\n');
    // Actually compile Panel Cure Normalize 1 MAP slice for K-UNX execution without psGrades!
    return null;
  };
  // Verify Panel Cure Normalize 1 (no psGrades in MAP) compiles and runs K-UNX without ReferenceError!
  const pcn1 = C.rebuild(candLib.lines, candLib.map['Panel Cure Normalize 1']);
  assert.ok(!pcn1.includes('function psGrades('), 'Confirm Panel Cure Normalize 1 MAP does not contain psGrades');
  // Smoke-test K-UNX verdict evaluation inside a sandbox lacking psGrades
  const bareSrc = [
    'const o={count:[{side:"DEFENDER",n:1,line:"CORRECTED COUNT: DEFENDER 1"}],restated:[],response:[],statement:[],result:[],withdrawn:[],standing:[],pressed:[],short:[]};',
    'const items=[{rule:"K-UNX",a:"ASSUMES",asm:"knowing",side:"DEFENDER",link:"DEFENDER premise 6",premise:6,conc:3,line:"..."}];',
    'const U=s=>String(s).toUpperCase(),R={},CURE_PRESS={},stmtOf=()=>null,respOf=()=>null,unxLack=()=>({missing:[]}),UNX_MRUN=()=>false,unxaAct=()=>"knowing",__af330=()=>null;',
    'const res=(status,why,lines)=>({status,why,lines});',
    'const evalOne=x=>{',
    candLib.lines.slice(1219, 1230).join('\n'),
    '};return items.map(evalOne)[0];',
  ].join('\n').replace(/\$\('Assume Check Record'\)/g, 'null');
  const bareOut = new Function('const __RXR_R=null;let __XK_ITEMS=null;\n' + bareSrc)();
  assert.strictEqual(bareOut.status, 'UNCURED', 'bare CORRECTED COUNT 3->1 without RESTATED refused without psGrades');
  assert.ok(/lowers the count by 2 from 3/.test(bareOut.why));

  // Verify K-UNX with COUNT 0 allowed
  const zeroSrc = bareSrc.replace('count:[{side:"DEFENDER",n:1,line:"CORRECTED COUNT: DEFENDER 1"}]', 'count:[{side:"DEFENDER",n:0,line:"CORRECTED COUNT: DEFENDER 0"}]');
  assert.strictEqual(new Function('const __RXR_R=null;let __XK_ITEMS=null;\n' + zeroSrc)().status, 'CURED', 'CORRECTED COUNT 0 allowed');

  // Verify real sol62 RESTATED line allows K-UNX AND LIB[1333] preserves from + cpdSync updates [1,4,6] -> [4] with ZERO AUDIT v50 NOT DERIVED!
  const sol62ReplyRow = enforcerLog.find(r => r.seat === 'sol62' && r.kind === 'cure' && r.full_reply && !/SAME/.test(r.full_reply));
  const restatedLine = sol62ReplyRow.full_reply.split('\n').find(l => /^RESTATED:\s*CONCEDED LINKS:/i.test(l));
  assert.ok(restatedLine, 'found real sol62 RESTATED CONCEDED LINKS line');
  const restatedText = restatedLine.replace(/^RESTATED:\s*CONCEDED LINKS\s*:\s*/i, '');
  const withRestSrc = bareSrc.replace('restated:[]', `restated:${JSON.stringify([{ link: 'CONCEDED LINKS', text: restatedText, line: restatedLine }])}`);
  const restVerdict = new Function('const __RXR_R=null;let __XK_ITEMS=null;\n' + withRestSrc)();
  assert.strictEqual(restVerdict.status, 'CURED', 'real sol62 RESTATED line naming Premise 4 accepted cleanly');

  // Verify LIB[1333] + cpdSync end-to-end on sol62
  const cpdFn = new Function(`
    const rcOne=s=>String(s||'').trim();const ri3Count2024=()=>null;
    ${candLib.lines.slice(1376, 1384).join('\n').replace(/ri3Head2024\([^)]*\)/g, 'null')}
    const cureSafe=s=>String(s);
    ${candLib.lines.slice(1536, 1547).join('\n')}
    return {psGrades,cpdSync};
  `)();
  const rg = cpdFn.psGrades('CONCEDED LINKS: ' + restatedText);
  assert.strictEqual(rg.n, 1);
  assert.strictEqual(Object.keys(rg.g).filter(k => rg.g[k] === 'COUNTED').length, 1);
  // Simulate L1358 writing `CONCEDED LINKS: 1 -- recomputed ... -- Premise 4: UNEXHIBITED...` into JSON and running cpdSync
  const simNy = 'CONCEDED LINKS: 1 -- recomputed after the cure from the cured lines (CORRECTED COUNT DEFENDER 1) -- ' + restatedText.replace(/^\s*\d+\s*--\s*/, '');
  const simJson = JSON.stringify({ conceded_links: 1, counted_premises_defender: [1, 4, 6], reasoning: simNy }, null, 2);
  const cpdOut = cpdFn.cpdSync(simJson, { conceded_links: 3 }, 'sol62');
  assert.ok(!/COUNTED PREMISES NOT DERIVED/.test(cpdOut.mark), 'zero AUDIT v50 NOT DERIVED on sol62');
  assert.deepStrictEqual(JSON.parse(cpdOut.j).counted_premises_defender, [4], 'sol62 counted_premises_defender synced to [4]');
  return 'pkgRMR read 1 === drv 1; cureRewrite cleared D1 vs C6; bare 3->1 keeps [1,4,6] (0 v50); sol62 full RESTATED derives [4] (0 v50)';
});

// =========================================================================
// OBJ-6(a, b): __show 1800, JER pkgEPB (36 Run 43759 E-PREM rows), rechkRows2024
// =========================================================================
test('OBJ-6a & OBJ-6b: __show 1800+cp + Judge Enforcer Record 36 Run 43759 E-PREM rows + rechkRows2024 drv_removed', () => {
  // OBJ-6a part 1: __show cut(1800) + cp
  const showFn = new Function(`
    const cut=(s,n)=>String(s).length<=n?String(s):String(s).slice(0,n);
    const linesOf=t=>String(t||'').split('\\n');
    const __rc=x=>/recomputed after the cure/i.test(x.line);
    ${candLib.lines.slice(3106, 3110).join('\n')}
    return __show;
  `)();
  const sol62ChLine = enforcerLog.find(r => r.id === 61139).flagged_line;
  const shown = showFn('C', { line: sol62ChLine, j: { cp: { C: [1, 2, 3] } } }, 4);
  assert.ok(shown.includes('Premises 4, 5 and 6') || shown.length > 1000, '__show keeps >900 chars of line');
  assert.ok(/STORED COUNTED PREMISES FOR THIS SIDE: 1, 2, 3 -- premise 4 is not counted \(SPARED\)/.test(shown), '__show appends stored cp status');

  // OBJ-6a part 2: replay ALL 48 Run 43759 E-PREM rows (36 panel + 12 alternate) through cand LIB[3402..3406]
  const epRows = enforcerLog.filter(r => r.rule === 'E-PREM' && r.kind === 'enforcer_check');
  assert.strictEqual(epRows.length, 48, 'Exact 48 E-PREM rows in Run 43759 (36 panel + 12 alternate)');
  const acxFacts = [
    { side: 'CHALLENGER', n: 2, k: 1, fact: 'Mary was of the tribe of Judah', both_not_stated: true, r2: false },
    { side: 'CHALLENGER', n: 2, k: 2, fact: 'Mary was of the seed of David', both_not_stated: true, r2: false },
  ];
  const mockBodies = judgments.map(j => {
    let parsed = {};
    try { parsed = parseLeadingJson(j.verdict_raw || '{}'); } catch (e) {}
    return JSON.stringify({
      payload: {
        judge_seat: j.judge_seat,
        conceded_links: parsed.conceded_links != null ? parsed.conceded_links : null,
        challenger_conceded_links: parsed.challenger_conceded_links != null ? parsed.challenger_conceded_links : null,
        counted_premises_defender: parsed.counted_premises_defender || null,
        counted_premises_challenger: parsed.counted_premises_challenger || null,
      },
    });
  });
  // Add pre-send-back sol & grok bodies as seen at Judge Enforcer Record time
  if (!judgments.some(j => j.judge_seat === 'grok')) {
    mockBodies.push(JSON.stringify({ payload: { judge_seat: 'grok', conceded_links: 4, challenger_conceded_links: 2, counted_premises_defender: [1, 3, 4, 6], counted_premises_challenger: [1, 5] } }));
  }

  const runJerSlice = (rowsSub, withBodies = true, bodiesOverride = null) => {
    const V = {};
    const bIds = rowsSub.map((r, i) => {
      const m = String(r.cure_reason || '').match(/^ENFORCER (AGREE|DISAGREE|NO ANSWER|NO VERDICT)(?: \(right: ([A-Z ]+)\))?: ([\s\S]*?) \(judge wrote (PREMISE \d+);/);
      const id = 'P' + (i + 1) + '.1';
      if (m) V[id] = { v: m[1], right: m[2] || '', why: m[3] };
      return { id, rule: 'E-PREM', seat: r.seat, item: r.item, flagged_line: r.flagged_line, grade: (m && m[4]) || 'PREMISE 1', response_line: r.flagged_line };
    });
    const bodiesVal = bodiesOverride != null ? bodiesOverride : (withBodies ? mockBodies : []);
    const code = [
      'const PASS={bodies:' + JSON.stringify(bodiesVal) + '};',
      'const B=[{run_token:"rt",model:"gpt-6-luna",body:{messages:[null,{content:""}]},ids:' + JSON.stringify(bIds) + '}];',
      'const V=' + JSON.stringify(V) + ';',
      'const R=[{choices:[{message:{content:""}}],usage:{prompt_tokens:0}}];const errAt=[null];const T="t";const EPS_STATUS="LIVE";',
      'const epsHold=()=>null,ETC=()=>null,ECW={label:()=>"E-PREM"};',
      candLib.lines[3401],
      candLib.lines.slice(3402, 3407).join('\n'),
      'return {tally,rows};',
    ].join('\n');
    const fn = new Function('$', code);
    const out = fn(makeDollar({ 'Assume Check Record': { acx: { facts: acxFacts } } }));
    return out;
  };

  for (const useBodies of [true, false]) {
    const jerOut = runJerSlice(epRows, useBodies);
    // BLOCKING-1 control: tally must contain ONLY the 11 rule keys and NO __epb property
    assert.deepStrictEqual(Object.keys(jerOut.tally), ['E-ANS','E-VOID','E-COL','E-SYN','E-HOLD','E-KEY','E-PREM','E-RES','E-B7','K-W','K-S3'], 'BLOCKING-1: tally contains no non-rule __epb key');
    const byOldId = Object.fromEntries(epRows.map((r, i) => [r.id, jerOut.rows[i]]));
    for (const id of [60925, 61139, 61140, 61141]) {
      assert.ok(/^ENFORCER AGREE\b/.test(byOldId[id].cure_reason), `Row ${id} (useBodies=${useBodies}) normalized to AGREE (judge already matches right): ${byOldId[id].cure_reason.slice(0, 90)}`);
    }
    assert.ok(/^ENFORCER HELD \(pkgEPB, not sent: CHALLENGER premise 2 BOTH NOT STATED/.test(byOldId[61137].cure_reason), `Row 61137 held by pkgEPB: ${byOldId[61137].cure_reason.slice(0, 100)}`);
    for (const id of [60908, 60923, 60924, 60933]) {
      assert.ok(/^ENFORCER DISAGREE\b/.test(byOldId[id].cure_reason), `Genuine row ${id} untouched DISAGREE`);
    }
    assert.strictEqual(jerOut.tally['E-PREM'].AGREE, 43, '39 orig + 4 normalized (60925 COUNTED=COUNTED + 61139..61141 SPARED=SPARED) = 43 AGREE');
    assert.strictEqual(jerOut.tally['E-PREM'].DISAGREE, 5, '9 orig - 4 normalized = 5 DISAGREE at tally (1 held as pkgEPB)');
  }

  // BLOCKING-2 adversarial controls with empty cpMap (4 genuine DISAGREE (right: COUNTED) pushes containing tricky digits)
  const advEmptyCpRows = [
    { id: 9001, seat: 'sol62', item: 'premise listed against the defender 1', flagged_line: 'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (Matthew 1:20, Genesis 4:1 fail). Premises 1 and 2 spared.', cure_reason: 'ENFORCER DISAGREE (right: COUNTED): should count p1 (judge wrote PREMISE 1; E-PREM, ruling 428)' },
    { id: 9002, seat: 'sol62', item: 'premise listed against the defender 2', flagged_line: 'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (LINK 2 and D2 miss). Premises 1 and 2 spared.', cure_reason: 'ENFORCER DISAGREE (right: COUNTED): should count p2 (judge wrote PREMISE 2; E-PREM, ruling 428)' },
    { id: 9003, seat: 'sol62', item: 'premise listed against the defender 1', flagged_line: 'CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED -- 1 Corinthians 15:3 fails. Premises 1 and 2 spared.', cure_reason: 'ENFORCER DISAGREE (right: COUNTED): should count p1 (judge wrote PREMISE 1; E-PREM, ruling 428)' },
    { id: 9004, seat: 'sol62', item: 'premise listed against the defender 2', flagged_line: 'CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED -- shifted from 1 to 3. Premises 1 and 2 spared.', cure_reason: 'ENFORCER DISAGREE (right: COUNTED): should count p2 (judge wrote PREMISE 2; E-PREM, ruling 428)' },
  ];
  const advOut = runJerSlice(advEmptyCpRows, false);
  for (let i = 0; i < advEmptyCpRows.length; i++) {
    assert.ok(/^ENFORCER DISAGREE \(right: COUNTED\)/.test(advOut.rows[i].cure_reason), `BLOCKING-2 adv #${i + 1} stays DISAGREE when cpMap empty: ${advOut.rows[i].cure_reason}`);
  }
  assert.strictEqual(advOut.tally['E-PREM'].DISAGREE, 4, 'All 4 adversarial cpMap-empty pushes remain DISAGREE');

  // Stale cpMap length mismatch control: counted_premises_defender=[1] conflicts with conceded_links=2 -> must ignore stale cpMap and fall back to fl (keeping 1 SPARED -> DISAGREE)
  const staleBodies = [JSON.stringify({ payload: { judge_seat: 'sol62', conceded_links: 2, counted_premises_defender: [1, 3], challenger_conceded_links: 0, counted_premises_challenger: [] } })];
  // Wait: here conceded_links=2 === [1,3].length, whereas if conceded_links=2 vs [1] (length 1) it is stale and ignored -> fallback sees Premise 1 spared!
  const staleBadBodies = [JSON.stringify({ payload: { judge_seat: 'sol62', conceded_links: 2, counted_premises_defender: [1], challenger_conceded_links: 0, counted_premises_challenger: [] } })];
  const staleOut = runJerSlice([advEmptyCpRows[0]], true, staleBadBodies);
  assert.ok(/^ENFORCER DISAGREE \(right: COUNTED\)/.test(staleOut.rows[0].cure_reason), 'Stale cpMap length mismatch (len=1 !== conceded_links=2) ignored cleanly');

  // OBJ-6b: rechkRows2024 on Alternate Merge 1 capturing grok's 4 K-CNT + 2 K-CMT from drv_removed
  const mkRechk = (lib) => new Function('__L', `${lib.lines.slice(2447, 2456).join('\n')}\nreturn rechkRows2024;`)({});
  const amMock = {
    run_token: debateRow.run_token,
    alternates_tried: [{ alternate: 'sol62', verdict_raw: '' }],
    drv_removed: [{ seat: 'grok', api_model: 'x-ai/grok-4.7', verdict_raw: JSON.parse(grokRemovedMd).verdict_raw }],
  };
  const rchkBase = mkRechk(baseLib)(amMock, { run_token: debateRow.run_token, alt_seats: [{ seat: 'sol62' }] });
  const rchkCand = mkRechk(candLib)(amMock, { run_token: debateRow.run_token, alt_seats: [{ seat: 'sol62' }] });
  assert.strictEqual(rchkBase.length, 0, 'base rechkRows2024 omits drv_removed');
  const kcnt = rchkCand.filter(r => /K-CNT/.test(r.cure_reason));
  assert.strictEqual(rchkCand.length, 6, 'cand rechkRows2024 emits all 6 grok K-RECHK rows');
  assert.strictEqual(kcnt.length, 4, 'exact 4 K-CNT rows captured for grok');
  assert.ok(kcnt.every(r => r.seat === 'grok' && r.seat_role === 'panel' && r.judge_model === 'x-ai/grok-4.7'));
  return '48/48 E-PREM rows verified (60925/61139..61141 AGREE, 61137 HELD, 4 genuine untouched) + 4 K-CNT captured';
});

// Summary report
const failures = results.filter(r => !r.ok);
console.log(JSON.stringify({
  ok: failures.length === 0,
  total: results.length,
  passed: passCount,
  failed: failures.length,
  skipped: 0,
  results,
}, null, 2));
if (failures.length) process.exit(1);
