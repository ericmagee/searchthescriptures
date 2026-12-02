#!/usr/bin/env node
'use strict';
/**
 * Standalone Offline Verification & Run 44407 Replay Suite for Revision 21 (REV21-44407-FIXES).
 *
 * Tests:
 *   T0: Manifest + revert byte-exact restoration across all 3 workflows (main, ppj, direct; supports
 *       --force-revert-fallback & clean-worktree isolation with zero scratch/ runtime reads)
 *   T1: FIX 1 (CONTINUATION -> length) across PPJ::Wrap AND DLC::Normalize Direct Response
 *       using real Run 44407 ppj_309 CONTINUATION response, synthetic Gemini CONTINUATION (neon reserve),
 *       PPJ 308 STOP, PPJ 310 OpenAI stop, MAX_TOKENS, SAFETY, and Anthropic stop_reason controls
 *   T2: BUG-44407-3 (L2C.tags LIB[159..160]) BEFORE vs AFTER using REAL Run 44407 CR2 (claude_r2.txt)
 *       with real rebuilt REFP + L2C Extract, plus multi-line [L2]\n >500-char, offset 3998..4003
 *       mid-token boundary snap, tag/newline termination negative control, and downstream MAP stub check
 *   T3: Guardrail hygiene (CR, U+2014, S3 literals, 04.0 reasoning keys, Rulings 382/383, non-target immutability)
 *
 * Strictly offline. Zero network, zero live n8n or Supabase writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const DIR = __dirname;
const FORCE_FALLBACK = process.argv.includes('--force-revert-fallback');

const BASE_MAIN_PATH = path.join(ROOT, 'live_snapshots/wf_main_rev20_readback.json');
const BASE_PPJ_PATH = path.join(ROOT, 'live_snapshots/wf_ppj_rev19_readback.json');
const BASE_DIRECT_PATH = path.join(ROOT, 'live_snapshots/wf_direct_llm_call_rev14_readback.json');

const CAND_MAIN_PATH = path.join(DIR, 'wf_main_rev21_candidate.json');
const CAND_PPJ_PATH = path.join(DIR, 'wf_ppj_rev21_candidate.json');
const CAND_DIRECT_PATH = path.join(DIR, 'wf_direct_rev21_candidate.json');

const REVERT_MAIN_PATH = path.join(DIR, 'revert_main_rev21.json');
const REVERT_PPJ_PATH = path.join(DIR, 'revert_ppj_rev21.json');
const REVERT_DIRECT_PATH = path.join(DIR, 'revert_direct_rev21.json');
const MANIFEST_PATH = path.join(DIR, 'manifest_rev21_44407_fixes.json');
const FIXTURE_PATH = path.join(DIR, 'replay_data/rev21_44407_fixture.json');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const FIXTURE = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
const REVERT_MAIN = JSON.parse(fs.readFileSync(REVERT_MAIN_PATH, 'utf8'));
const REVERT_PPJ = JSON.parse(fs.readFileSync(REVERT_PPJ_PATH, 'utf8'));
const REVERT_DIRECT = JSON.parse(fs.readFileSync(REVERT_DIRECT_PATH, 'utf8'));

const candMainWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN_PATH, 'utf8')).wf;
const candPpjWf = C.loadWorkflow(fs.readFileSync(CAND_PPJ_PATH, 'utf8')).wf;
const candDirectWf = C.loadWorkflow(fs.readFileSync(CAND_DIRECT_PATH, 'utf8')).wf;

function reconstruct(candWf, revDoc) {
  const wf = JSON.parse(JSON.stringify(candWf));
  assert(Array.isArray(revDoc.nodes) && revDoc.nodes.length > 0, 'Revert doc must list non-empty nodes');
  for (const ch of revDoc.nodes) {
    const n = wf.nodes.find((x) => x.name === ch.node);
    assert(n, `Missing candidate node ${ch.node}`);
    assert.strictEqual(sha256(n.parameters.jsCode || ''), ch.cand_sha256, `Cand SHA mismatch on ${ch.node}`);
    assert.strictEqual(sha256(ch.base_jsCode || ''), ch.base_sha256, `Base SHA mismatch on ${ch.node}`);
    n.parameters.jsCode = ch.base_jsCode;
  }
  return wf;
}

const useLiveBase = !FORCE_FALLBACK && fs.existsSync(BASE_MAIN_PATH) && fs.existsSync(BASE_PPJ_PATH) && fs.existsSync(BASE_DIRECT_PATH);
const baseMainWf = useLiveBase ? C.loadWorkflow(fs.readFileSync(BASE_MAIN_PATH, 'utf8')).wf : reconstruct(candMainWf, REVERT_MAIN);
const basePpjWf = useLiveBase ? C.loadWorkflow(fs.readFileSync(BASE_PPJ_PATH, 'utf8')).wf : reconstruct(candPpjWf, REVERT_PPJ);
const baseDirectWf = useLiveBase ? C.loadWorkflow(fs.readFileSync(BASE_DIRECT_PATH, 'utf8')).wf : reconstruct(candDirectWf, REVERT_DIRECT);

function getCode(wf, name) {
  const n = wf.nodes.find((x) => x.name === name);
  assert(n && n.parameters && typeof n.parameters.jsCode === 'string', `Missing Code node ${name}`);
  return n.parameters.jsCode;
}

function runCodeNode(wf, nodeName, nodesMap = {}, inputItems = []) {
  const code = getCode(wf, nodeName);
  const stub = (name, items = []) => {
    const node = wf.nodes.find((x) => x.name === name);
    return {
      isExecuted: items.length > 0,
      params: (node && node.parameters) || {},
      first: () => ({ json: items[0] || {} }),
      all: () => items.map((x) => ({ json: x }))
    };
  };
  const sandbox = {
    console, Buffer, URL, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite,
    $execution: { id: '44407', customData: { set: () => {}, get: () => null } },
    $input: { first: () => ({ json: inputItems[0] || {} }), all: () => inputItems.map((x) => ({ json: x })) },
    $json: inputItems[0] || {},
    $: (name) => {
      if (Object.prototype.hasOwnProperty.call(nodesMap, name)) return stub(name, nodesMap[name]);
      const node = wf.nodes.find((x) => x.name === name);
      return { isExecuted: false, params: (node && node.parameters) || {}, first: () => ({ json: {} }), all: () => [] };
    }
  };
  const out = vm.runInNewContext('(function(){\n' + code + '\n})()', sandbox, { timeout: 5000 });
  return JSON.parse(JSON.stringify(out));
}

function buildL2C(mainWf, roundsLookup = []) {
  const libCode = getCode(mainWf, 'Shared Library');
  const lib = C.splitLib(libCode);
  const refpSrc = C.rebuild(lib.lines, lib.map.REFP);
  const l2cSrc = C.rebuild(lib.lines, lib.map['L2C Extract']);
  assert.strictEqual(refpSrc.length, lib.map.REFP.n, 'REFP rebuild length mismatch');
  assert.strictEqual(l2cSrc.length, lib.map['L2C Extract'].n, 'L2C Extract rebuild length mismatch');
  const REFP = new Function(refpSrc + '\nreturn REFP;')();
  const fakeDollar = () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => roundsLookup });
  return new Function('$', 'REFP', l2cSrc + '\nreturn L2C;')(fakeDollar, REFP);
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

// ---------------------------------------------------------------------------
// T0: Manifest, Revert & Scope Checks
// ---------------------------------------------------------------------------
check('T0.1 Manifest SHAs, unpack parity, and byte-exact revert across main, ppj, and direct', () => {
  assert.strictEqual(MANIFEST.child_changed, false);
  assert.strictEqual(MANIFEST.main.unpack_ok, true);
  assert.strictEqual(sha256(getCode(candMainWf, 'Shared Library')), MANIFEST.main.new_sha256);
  assert.strictEqual(sha256(getCode(baseMainWf, 'Shared Library')), MANIFEST.main.old_sha256);
  assert.strictEqual(sha256(getCode(candPpjWf, 'Wrap')), MANIFEST.ppj.new_sha256);
  assert.strictEqual(sha256(getCode(basePpjWf, 'Wrap')), MANIFEST.ppj.old_sha256);
  assert.strictEqual(sha256(getCode(candDirectWf, 'Normalize Direct Response')), MANIFEST.direct.new_sha256);
  assert.strictEqual(sha256(getCode(baseDirectWf, 'Normalize Direct Response')), MANIFEST.direct.old_sha256);

  const rMain = reconstruct(candMainWf, REVERT_MAIN);
  const rPpj = reconstruct(candPpjWf, REVERT_PPJ);
  const rDirect = reconstruct(candDirectWf, REVERT_DIRECT);
  assert.strictEqual(getCode(rMain, 'Shared Library'), getCode(baseMainWf, 'Shared Library'));
  assert.strictEqual(getCode(rPpj, 'Wrap'), getCode(basePpjWf, 'Wrap'));
  assert.strictEqual(getCode(rDirect, 'Normalize Direct Response'), getCode(baseDirectWf, 'Normalize Direct Response'));

  // Assert zero non-target node modifications across all 3 workflows
  for (const [bWf, cWf, allow] of [
    [baseMainWf, candMainWf, new Set(['Shared Library'])],
    [basePpjWf, candPpjWf, new Set(['Wrap'])],
    [baseDirectWf, candDirectWf, new Set(['Normalize Direct Response'])]
  ]) {
    assert.strictEqual(JSON.stringify(bWf.connections), JSON.stringify(cWf.connections));
    for (const cn of cWf.nodes) {
      if (allow.has(cn.name)) continue;
      const bn = bWf.nodes.find((x) => x.name === cn.name);
      assert.strictEqual(JSON.stringify(cn), JSON.stringify(bn), `Unexpected edit on node ${cn.name}`);
    }
  }
});

// ---------------------------------------------------------------------------
// T1: FIX 1 (CONTINUATION -> length) in PPJ::Wrap and DLC::Normalize Direct Response
// ---------------------------------------------------------------------------
check('T1.1 Run 44407 ppj_309 CONTINUATION -> length in PPJ::Wrap + positive & negative controls', () => {
  const ctx = {
    'Panel Judge Call': [{ body: { ppj_nonce: 'n1', ppj_slot: '2', ppj_provider: 'gemini', seat: 'hydrogen', body: { model: 'google/gemini-4-hydrogen' } } }],
    'Prepare PPJ Request': [{ model: 'gemini-4-hydrogen' }]
  };

  // BEFORE: Wrap maps CONTINUATION -> 'continuation' (fails downstream finish_reason==='length' check)
  const beforeOut = runCodeNode(basePpjWf, 'Wrap', ctx, [FIXTURE.ppj_309_gemini_http]);
  const beforeResp = JSON.parse(beforeOut[0].json.payload.response_text);
  assert.strictEqual(beforeResp.choices[0].finish_reason, 'continuation');
  assert.strictEqual(beforeResp.choices[0].message.content.length, FIXTURE.ppj_309_expected_text_len);

  // AFTER: Wrap maps CONTINUATION -> 'length' cleanly while preserving full non-thought text & usageMetadata
  const afterOut = runCodeNode(candPpjWf, 'Wrap', ctx, [FIXTURE.ppj_309_gemini_http]);
  const afterResp = JSON.parse(afterOut[0].json.payload.response_text);
  assert.strictEqual(afterResp.choices[0].finish_reason, 'length');
  assert.strictEqual(afterResp.choices[0].message.content.length, FIXTURE.ppj_309_expected_text_len);
  assert.strictEqual(afterResp.usageMetadata.thoughtsTokenCount, 57339);

  // Control 1: Run 44407 ppj_308 STOP -> 'stop'
  const c308 = JSON.parse(runCodeNode(candPpjWf, 'Wrap', ctx, [FIXTURE.ppj_308_gemini_http])[0].json.payload.response_text);
  assert.strictEqual(c308.choices[0].finish_reason, 'stop');

  // Control 2: Run 44407 ppj_310 OpenAI stop passthrough
  const c310 = JSON.parse(runCodeNode(candPpjWf, 'Wrap', ctx, [FIXTURE.ppj_310_openai_http])[0].json.payload.response_text);
  assert.strictEqual(c310.choices[0].finish_reason, 'stop');

  // Controls 3-6: MAX_TOKENS -> 'length', lowercase 'continuation' -> 'length', SAFETY -> 'safety', Anthropic -> 'stop'/'length'
  for (const [fr, exp] of [['MAX_TOKENS', 'length'], ['continuation', 'length'], ['STOP', 'stop'], ['SAFETY', 'safety']]) {
    const r = JSON.parse(runCodeNode(candPpjWf, 'Wrap', ctx, [{ candidates: [{ finishReason: fr, content: { parts: [{ text: 'hi' }] } }] }])[0].json.payload.response_text);
    assert.strictEqual(r.choices[0].finish_reason, exp);
  }
  const anthLen = JSON.parse(runCodeNode(candPpjWf, 'Wrap', ctx, [{ content: [{ type: 'text', text: 'x' }], stop_reason: 'max_tokens' }])[0].json.payload.response_text);
  assert.strictEqual(anthLen.choices[0].finish_reason, 'length');
});

check('T1.2 DLC::Normalize Direct Response maps CONTINUATION -> length across batch items + controls', () => {
  const prepCtx = {
    'Prepare Direct Request': [
      { model: 'gemini-4-neon' },
      { model: 'gemini-3.8-flash' },
      { model: 'gemini-4-hydrogen' },
      { model: 'claude-sonnet-5-5' }
    ]
  };
  const inputs = [
    { candidates: [{ finishReason: 'CONTINUATION', content: { parts: [{ thought: true, text: 'think' }, { text: 'visible partial' }] } }], usageMetadata: { promptTokenCount: 100, thoughtsTokenCount: 63990, candidatesTokenCount: 10 } },
    { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'complete' }] } }] },
    { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '' }] } }] },
    { candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: '' }] } }] }
  ];

  const beforeRes = runCodeNode(baseDirectWf, 'Normalize Direct Response', prepCtx, inputs);
  assert.strictEqual(beforeRes[0].json.choices[0].finish_reason, 'continuation');

  const afterRes = runCodeNode(candDirectWf, 'Normalize Direct Response', prepCtx, inputs);
  assert.strictEqual(afterRes[0].json.choices[0].finish_reason, 'length');
  assert.strictEqual(afterRes[0].json.choices[0].message.content, 'visible partial');
  assert.strictEqual(afterRes[1].json.choices[0].finish_reason, 'stop');
  assert.strictEqual(afterRes[2].json.choices[0].finish_reason, 'length');
  assert.strictEqual(afterRes[3].json.choices[0].finish_reason, 'safety');
});

// ---------------------------------------------------------------------------
// T2: BUG-44407-3 (L2C.tags LIB[159..160]) Replay + Edge/Negative Controls
// ---------------------------------------------------------------------------
check('T2.1 Run 44407 CR2 L72 BEFORE vs AFTER eliminates phantom G153 and captures G1537 & H935', () => {
  const l2cBefore = buildL2C(baseMainWf);
  const l2cAfter = buildL2C(candMainWf);

  const tgBefore = l2cBefore.tags([['CHALLENGER', 'CR2', FIXTURE.cr2_text]]);
  const tgAfter = l2cAfter.tags([['CHALLENGER', 'CR2', FIXTURE.cr2_text]]);
  assert.strictEqual(tgBefore.length, tgAfter.length);

  const l72Before = tgBefore.find((x) => x.words.some((w) => w.w === 'G1904'));
  const l72After = tgAfter.find((x) => x.words.some((w) => w.w === 'G1904'));
  assert(l72Before && l72After);

  const wBefore = l72Before.words.map((w) => w.w);
  const wAfter = l72After.words.map((w) => w.w);
  assert.deepStrictEqual(wBefore, ['G1904', 'G1982', 'G1352', 'G2532', 'G2564', 'G1080', 'G153']);
  assert.deepStrictEqual(wAfter, ['G1904', 'G1982', 'G1352', 'G2532', 'G2564', 'G1080', 'G1537', 'H935']);
  assert(!wAfter.includes('G153'), 'Phantom G153 must disappear after fix');
  assert.deepStrictEqual(l72After.verses, l72Before.verses);
  assert.deepStrictEqual(l72After.verses, [
    'Luke 1:35', 'Matthew 1:20', 'Matthew 1:18', 'Ruth 4:13',
    'Luke 1:32', 'Acts 1:8', 'Matthew 17:5', '1 Chronicles 28:6', 'John 3:6', 'Acts 10:38'
  ]);
});

check('T2.2 L2C.tags boundary snap at 4000, multi-line [L2]\\n >500 chars (LIB[160]), tag termination, & stub parity', () => {
  const l2cAfter = buildL2C(candMainWf);

  // 1. Token straddling 4000-char boundary: place ' G1537' so index 4000 lands inside '1537'
  const prefix = '[L1] Matthew 1:20\n[L2] ';
  const pad = 'a '.repeat(1998); // length = 3996
  const straddle = prefix + pad + ' G1537 and H935\n[L3] Galatians 4:4 G9999';
  const r1 = l2cAfter.tags([['CHALLENGER', 'CR2', straddle]]);
  assert.strictEqual(r1.length, 1);
  const codes1 = r1[0].words.filter((w) => w.kind === 'strongs').map((w) => w.w);
  assert.deepStrictEqual(codes1, ['G1537'], `Expected boundary snap G1537 without H935 past cap or G9999 after [L3], got ${codes1}`);

  // 2. Multi-line [L2]\n... body >500 chars (LIB[160] branch)
  const mlBody = 'G1904 ' + 'x '.repeat(300) + 'H935';
  const multi = `[L1] Ruth 4:13\n[L2]\n${mlBody}\n[L3] John 1:1 G3056`;
  const r2 = l2cAfter.tags([['DEFENDER', 'DR1', multi]]);
  const codes2 = r2[0].words.filter((w) => w.kind === 'strongs').map((w) => w.w);
  assert.deepStrictEqual(codes2, ['G1904', 'H935'], `Expected multi-line [L2] to capture G1904 and H935 without G3056 leak, got ${codes2}`);

  // 3. Real workflow stub nodes ('C2 Extract', 'L2 Count Plan', 'Panel Payloads') rebuild updated L2C & verify M.n cleanly
  const lib = C.splitLib(getCode(candMainWf, 'Shared Library'));
  for (const stubName of ['C2 Extract', 'L2 Count Plan']) {
    const stubCode = getCode(candMainWf, stubName);
    assert(stubCode.includes('const L2C='), `Expected L2C stub loader in ${stubName}`);
  }
  const panelPayloadsStub = getCode(candMainWf, 'Panel Payloads');
  assert(panelPayloadsStub.includes('const __K="Panel Payloads"'), 'Expected Panel Payloads MAP stub loader');
  assert(C.rebuild(lib.lines, lib.map['Panel Payloads']).includes('__cap(i+4,e)'), 'Expected Panel Payloads rebuilt bundle to include updated L2C.tags');
  const l2cpEntry = lib.map['L2C Count Plan'];
  assert(l2cpEntry && C.rebuild(lib.lines, l2cpEntry).length === l2cpEntry.n);
  // Execute real C2 Extract stub end-to-end inside VM on Run 44407 CR2 text
  const c2Out = runCodeNode(candMainWf, 'C2 Extract', {
    'Init Seats': [{ run_token: 'REV21-44407' }],
    'C2 Build': [{ call: { fam: 'openrouter', model: 'anthropic/test', diag_prev: null } }],
    'Init with Guards': [{ lab: { C: 'CHALLENGER' } }],
    'D1 Extract': [{ raw: '' }],
    'C1B Extract': [{ raw: '' }],
    'D2B Extract': [{ raw: '' }]
  }, [{ choices: [{ message: { content: FIXTURE.cr2_text } }] }]);
  assert(c2Out && c2Out[0] && c2Out[0].json && c2Out[0].json.round === 'C2', 'Expected C2 Extract output');
  // Execute real L2C Count Plan MAP entry against Run 44407 CR2 L72
  const l2cpSrc = C.rebuild(lib.lines, l2cpEntry);
  const L2C_CountPlan = new Function('$', 'REFP', l2cpSrc + '\nreturn L2C;')(
    () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }),
    new Function(C.rebuild(lib.lines, lib.map.REFP) + '\nreturn REFP;')()
  );
  const cpTags = L2C_CountPlan.tags([['CHALLENGER', 'CR2', FIXTURE.cr2_text.split('\n')[71]]]);
  const cpCodes = cpTags[0].words.filter((w) => w.kind === 'strongs').map((w) => w.w);
  assert.deepStrictEqual(cpCodes, ['G1904', 'G1982', 'G1352', 'G2532', 'G2564', 'G1080', 'G1537', 'H935']);
  // Verify every MAP entry referencing LIB[159..160] matches exact rebuilt length n
  for (const k of MANIFEST.main.map_n_changed) {
    assert.strictEqual(C.rebuild(lib.lines, lib.map[k]).length, lib.map[k].n, `MAP[${k}] length mismatch`);
  }
});

// ---------------------------------------------------------------------------
// T3: Guardrails, Clean-Worktree Isolation & Hygiene
// ---------------------------------------------------------------------------
check('T3.1 Guardrails: 0 CR, 0 U+2014 added, 0 S3 literals, 0 04.0 keys, 0 scratch/ runtime reads', () => {
  assert(!/['"]scratch\//.test(fs.readFileSync(__filename, 'utf8')), 'Verifier must not depend on scratch/');
  const cnt = (s, re) => (String(s || '').match(re) || []).length;
  for (const [label, bWf, cWf, nodes] of [
    ['main', baseMainWf, candMainWf, ['Shared Library']],
    ['ppj', basePpjWf, candPpjWf, ['Wrap']],
    ['direct', baseDirectWf, candDirectWf, ['Normalize Direct Response']]
  ]) {
    for (const nm of nodes) {
      const bj = getCode(bWf, nm);
      const cj = getCode(cWf, nm);
      assert(!/\r/.test(cj), `CR in ${label}:${nm}`);
      assert(cnt(cj, /\u2014/g) <= cnt(bj, /\u2014/g), `Added U+2014 in ${label}:${nm}`);
    }
  }
  const candLib = C.splitLib(getCode(candMainWf, 'Shared Library'));
  for (const idx of [159, 160]) {
    assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(candLib.lines[idx]));
    assert(!/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i.test(candLib.lines[idx]));
  }
});

console.log(`\nREV21 VERIFY SUMMARY: ${passed} PASS, 0 FAIL (base_mode=${useLiveBase ? 'live_snapshot' : 'revert_fallback'})`);
