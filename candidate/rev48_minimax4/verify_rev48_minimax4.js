#!/usr/bin/env node
'use strict';

/**
 * Fast Offline VM Verifier for REV48-MINIMAX4-DEBATER-CANDIDATE.
 *
 * Tests Accept Build -> Init Seats -> Resolve Seats -> D1 Build / C1 Build / QR Final / Format Markdown
 * for {defender:{engine:'minimax4',profile:'oracle'}, challenger:{engine:'spark',profile:'plain'}}
 * plus reverse polarity, negative controls (alt_minimax3, alt_minimax31, generic minimax, deepseek,
 * misconfigured non-minimax4 seat with family:'minimax'), and structural/hash/hygiene invariants.
 *
 * Strictly offline: zero live n8n edits, zero DB writes, zero network calls.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev48_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev48_minimax4.json');
const OPS_PATH = path.join(__dirname, 'ops_rev48_minimax4.json');
const REV_PATH = path.join(__dirname, 'revert_rev48_minimax4.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');

let passCount = 0;
let failCount = 0;

function check(id, cond, detail) {
  if (cond) {
    passCount++;
    console.log(`PASS [${id}] ${detail}`);
  } else {
    failCount++;
    console.error(`FAIL [${id}] ${detail}`);
  }
}

function canonInfoFromFile(filePath) {
  const out = execFileSync('python', [path.join(ROOT, 'tools', 'verify_canon_md5.py'), filePath], { encoding: 'utf8' });
  const m = out.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  if (!m) throw new Error('Unexpected verify_canon_md5 output: ' + out);
  return { canon_md5: m[1], canon_bytes: Number(m[2]) };
}

function canonInfoObj(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodesJs = wf.nodes
    .map(n => [n.name, n.type, (n.parameters && n.parameters.jsCode) || ''])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const rawCanon = JSON.stringify({ connections: wf.connections || {}, nodes: nodesJs });
  return crypto.createHash('md5').update(rawCanon, 'utf8').digest('hex');
}

function applyNodeOps(wfObj, doc) {
  const out = JSON.parse(JSON.stringify(wfObj));
  const wf = out.workflow || out;
  const byName = Object.fromEntries(wf.nodes.map(n => [n.name, n]));
  for (const item of doc.main.nodes) {
    byName[item.node].parameters.jsCode = item.base_jsCode;
  }
  return out;
}

function byNameMap(wfObj) {
  const wf = wfObj.workflow || wfObj;
  return Object.fromEntries(wf.nodes.map(n => [n.name, n]));
}

function runCodeNode(wfMap, nodeName, { inputItems = [], nodeData = {}, executionId = '99999' } = {}) {
  const code = wfMap[nodeName].parameters.jsCode;
  const customDataStore = {};
  const $execution = {
    id: String(executionId),
    customData: {
      set: (k, v) => { customDataStore[k] = v; },
      get: (k) => customDataStore[k],
    },
  };
  const $input = {
    first: () => inputItems[0] || { json: {} },
    all: () => inputItems,
  };
  const $ = (name) => {
    if (name === 'Shared Library') {
      return { params: { jsCode: wfMap['Shared Library'].parameters.jsCode } };
    }
    const entry = nodeData[name];
    if (!entry) {
      return {
        isExecuted: false,
        first: () => { throw new Error(`Mock node "${name}" not executed`); },
        all: () => [],
      };
    }
    const arr = Array.isArray(entry) ? entry : [entry];
    const items = arr.map(x => (x && typeof x === 'object' && 'json' in x ? x : { json: x }));
    return {
      isExecuted: true,
      first: () => items[0],
      all: () => items,
    };
  };
  const ctx = vm.createContext({
    $,
    $input,
    $execution,
    console,
    Date,
    Math,
    JSON,
    Set,
    Map,
    Proxy,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
  });
  const fn = vm.runInContext(`(function(){ ${code}\n})`, ctx, { filename: `${nodeName}.js` });
  const out = fn();
  return { out, customData: customDataStore };
}

// Realistic live-shape Judge Order and Model Config rows
const JUDGE_ORDER = {
  version: 99,
  panel: ['qwen4max', 'sol', 'grok', 'ergo', 'spark', 'minimax4', 'sol62', 'sonnet', 'opus'],
  alternate: ['neon', 'hydrogen', 'glm', 'alt_minimax31'],
};

const MODEL_CONFIG_ROWS = [
  { seat: 'minimax4', provider: 'openrouter', api_model: 'minimax/minimax-m4', max_tokens: 131072, family: 'minimax', jfl_move: false },
  { seat: 'spark', provider: 'meta', api_model: 'meta/muse-spark-2026', max_tokens: 131072, family: 'meta', jfl_move: false },
  { seat: 'qwen4max', provider: 'qwen', api_model: 'qwen/qwen4-max', max_tokens: 65536, family: 'qwen', jfl_move: false },
  { seat: 'sol', provider: 'openrouter', api_model: 'openai/gpt-5.4-pro', max_tokens: 64000, family: 'openai', jfl_move: false },
  { seat: 'sol62', provider: 'openrouter', api_model: 'openai/gpt-6.2', max_tokens: 64000, family: 'openai', jfl_move: false },
  { seat: 'grok', provider: 'openrouter', api_model: 'x-ai/grok-4.20', max_tokens: 64000, family: 'xai', jfl_move: false },
  { seat: 'ergo', provider: 'openrouter', api_model: 'google/gemini-3.5-pro', max_tokens: 64000, family: 'google', jfl_move: false },
  { seat: 'neon', provider: 'openrouter', api_model: 'google/gemini-4-neon', max_tokens: 64000, family: 'google', jfl_move: false },
  { seat: 'hydrogen', provider: 'openrouter', api_model: 'google/gemini-4-hydrogen', max_tokens: 64000, family: 'google', jfl_move: false },
  { seat: 'glm', provider: 'openrouter', api_model: 'z-ai/glm-5.1', max_tokens: 64000, family: 'zhipu', jfl_move: false },
  { seat: 'sonnet', provider: 'anthropic', api_model: 'anthropic/claude-sonnet-4.6', max_tokens: 64000, family: 'anthropic', jfl_move: false },
  { seat: 'opus', provider: 'anthropic', api_model: 'anthropic/claude-opus-4.6', max_tokens: 64000, family: 'anthropic', jfl_move: false },
  { seat: 'claude_synthesis', provider: 'anthropic', api_model: 'anthropic/claude-sonnet-4.6', max_tokens: 64000, family: 'anthropic', jfl_move: false },
  { seat: 'deepseek_debate', provider: 'deepseek', api_model: 'deepseek-flash', max_tokens: 64000, family: 'deepseek', jfl_move: false },
  { seat: 'alt_minimax31', provider: 'openrouter', api_model: 'minimax/minimax-m3.1-flash', max_tokens: 64000, family: 'minimax', jfl_move: false },
  { seat: 'alt_minimax3', provider: 'openrouter', api_model: 'minimax/minimax-m3', max_tokens: 64000, family: 'minimax', jfl_move: false },
];

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const opsDoc = JSON.parse(fs.readFileSync(OPS_PATH, 'utf8'));
const revDoc = JSON.parse(fs.readFileSync(REV_PATH, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

const baseMap = byNameMap(baseWf);
const candMap = byNameMap(candWf);

// ======================== SUITE 0: STRUCTURAL, HASH & HYGIENE ========================
console.log('\n=== Suite 0: Structural, Hash, Round-Trip & Hygiene Checks ===');

const baseC = canonInfoFromFile(BASE_PATH);
const candC = canonInfoFromFile(CAND_PATH);
check('S0-1', baseC.canon_md5 === '2f925f1b05fef7d5e31550dd5aa90aaa', `Base canon_md5 === ${baseC.canon_md5} (${baseC.canon_bytes} bytes)`);
check('S0-2', candC.canon_md5 === manifest.candidate.canon_md5 && candC.canon_md5 !== baseC.canon_md5, `Cand canon_md5 === ${candC.canon_md5} (${candC.canon_bytes} bytes)`);

const changedNodes = Object.keys(baseMap).filter(k => JSON.stringify(baseMap[k]) !== JSON.stringify(candMap[k])).sort();
check('S0-3', JSON.stringify(changedNodes) === JSON.stringify(['Accept Build', 'Init Seats', 'Resolve Seats']), `Exact 3 changed nodes: ${JSON.stringify(changedNodes)}`);
check('S0-4', JSON.stringify(baseWf.connections) === JSON.stringify(candWf.connections), 'Connections 100% untouched');
check('S0-5', baseMap['Shared Library'].parameters.jsCode === candMap['Shared Library'].parameters.jsCode, 'Shared Library 100% byte-identical');
check('S0-6', baseMap['Init with Guards'].parameters.jsCode === candMap['Init with Guards'].parameters.jsCode, 'Init with Guards (Rulings 382/383) 100% byte-identical');

const roundtripBaseOk = canonInfoObj(applyNodeOps(candWf, revDoc)) === canonInfoObj(baseWf);
const roundtripCandOk = canonInfoObj(applyNodeOps(baseWf, opsDoc)) === canonInfoObj(candWf);
check('S0-7', roundtripBaseOk && roundtripCandOk, `ops/revert exact round-trip (revert->base=${roundtripBaseOk}, ops->cand=${roundtripCandOk})`);

let noReasoningOrCacheDelta = true;
for (const nm of changedNodes) {
  const b = baseMap[nm].parameters.jsCode;
  const c = candMap[nm].parameters.jsCode;
  if ((b.match(/reasoning/g) || []).length !== (c.match(/reasoning/g) || []).length) noReasoningOrCacheDelta = false;
  if ((b.match(/cache_control/g) || []).length !== (c.match(/cache_control/g) || []).length) noReasoningOrCacheDelta = false;
}
check('S0-8', noReasoningOrCacheDelta, 'Zero 04.0 reasoning or OpenRouter cache_control deltas');

const hygieneFiles = ['README.md', 'build_rev48_minimax4.py', 'patch_rev48_minimax4.json', 'verify_rev48_minimax4.js', 'wf_main_rev48_minimax4.report.json', 'manifest.json'];
let hygieneOk = true;
for (const fn of hygieneFiles) {
  const fp = path.join(__dirname, fn);
  if (!fs.existsSync(fp)) { hygieneOk = false; continue; }
  const raw = fs.readFileSync(fp);
  const txt = raw.toString('utf8');
  if (raw.includes(Buffer.from('\r\n'))) hygieneOk = false;
  if (txt.includes('\u2014') || txt.includes('\u2013')) hygieneOk = false;
}
check('S0-9', hygieneOk, `Static hygiene PASS across ${hygieneFiles.length} candidate scripts/docs (cr=0, em=0, en=0)`);

// ======================== SUITE 1: E2E PIPELINE (minimax4 oracle vs spark plain) ========================
console.log('\n=== Suite 1: E2E Pipeline (minimax4 oracle vs spark plain) ===');

const reqBody = {
  topic: 'Did Moses write the Pentateuch?',
  defender: { engine: 'minimax4', profile: 'oracle' },
  challenger: { engine: 'spark', profile: 'plain' },
};

// 1a. Accept Build (lazy_accept: true default AND lazy_accept: false)
const accLazy = runCodeNode(candMap, 'Accept Build', {
  inputItems: MODEL_CONFIG_ROWS.map(r => ({ json: r })),
  nodeData: {
    'Debate Start': { body: reqBody },
    'Judge Order Read': JUDGE_ORDER,
  },
});
const accLazySeats = accLazy.out.map(x => x.json.acc.seat);
check('S1-1', JSON.stringify(accLazySeats) === JSON.stringify(['qwen4max', 'sol', 'grok']), `Accept Build (lazy_accept=true) asks exact 3 panel seats ${JSON.stringify(accLazySeats)} and skips minimax4/spark/sol62/alt_minimax31`);

const accFull = runCodeNode(candMap, 'Accept Build', {
  inputItems: MODEL_CONFIG_ROWS.map(r => ({ json: r })),
  nodeData: {
    'Debate Start': { body: { ...reqBody, lazy_accept: false } },
    'Judge Order Read': JUDGE_ORDER,
  },
});
const accFullSeats = accFull.out.map(x => x.json.acc.seat);
check(
  'S1-2',
  !accFullSeats.includes('minimax4') && !accFullSeats.includes('spark') && !accFullSeats.includes('alt_minimax31') && !accFullSeats.includes('sol62'),
  `Accept Build (lazy_accept=false) excludes minimax4, spark, alt_minimax31, sol62 -> asked ${JSON.stringify(accFullSeats)}`
);

// 1b. Init Seats
const agrObj = {
  seats: accLazySeats.map(s => ({ seat: s, status: 'AGREED', placed: true })),
};
const initRes = runCodeNode(candMap, 'Init Seats', {
  inputItems: [{ json: { src: { body: reqBody }, acc: agrObj } }],
  nodeData: {
    'Judge Order Read': JUDGE_ORDER,
    'Accept Models': MODEL_CONFIG_ROWS,
  },
});
const S = initRes.out[0].json;
check(
  'S1-3',
  S.defender.engine === 'minimax4' && S.defender.profile === 'oracle' && S.defender.fam === 'openrouter' && S.defender.mc_seat === 'minimax4' &&
  S.challenger.engine === 'spark' && S.challenger.profile === 'plain' && S.challenger.fam === 'meta' && S.challenger.mc_seat === 'spark',
  `Init Seats resolves D=${JSON.stringify(S.defender)} C=${JSON.stringify(S.challenger)}`
);
check(
  'S1-4',
  JSON.stringify(S.panel_order) === JSON.stringify(['qwen4max', 'sol', 'grok']) && S.panel_reserve === 'ergo',
  `Init Seats panel_order=${JSON.stringify(S.panel_order)}, panel_reserve=${S.panel_reserve}`
);
check(
  'S1-5',
  !S.alt_order.includes('minimax4') && !S.alt_order.includes('spark') && !S.alt_order.includes('alt_minimax31') && !S.alt_order.includes('sol62'),
  `Init Seats alt_order excludes minimax4/spark/alt_minimax31/sol62: ${JSON.stringify(S.alt_order)}`
);

// 1c. Resolve Seats
const resRes = runCodeNode(candMap, 'Resolve Seats', {
  inputItems: [{ json: S }],
  nodeData: {
    'Init Seats': S,
    'Fetch Models': MODEL_CONFIG_ROWS,
    'Fetch Drift Guards': [{ rule_num: 1, priority: 'CRITICAL', subject: 'Test', rule: 'Test guard' }],
    'Fetch Tensions': [],
  },
});
const RS = resRes.out[0].json;
check(
  'S1-6',
  RS.defender.fam === 'openrouter' && RS.defender.model === 'minimax/minimax-m4' && RS.defender.tok === 131072 &&
  RS.debaters[0].family === 'minimax' && RS.challenger.fam === 'meta' && RS.challenger.model === 'meta/muse-spark-2026' &&
  RS.debaters[1].family === 'meta',
  `Resolve Seats D={fam:${RS.defender.fam},model:${RS.defender.model},tok:${RS.defender.tok},family:${RS.debaters[0].family}}, C={fam:${RS.challenger.fam},model:${RS.challenger.model},family:${RS.debaters[1].family}}`
);
check(
  'S1-7',
  JSON.stringify(RS.judges.map(j => j.seat)) === JSON.stringify(['qwen4max', 'sol', 'grok']) &&
  RS.reserve && RS.reserve.seat === 'ergo' &&
  RS.enforcer && RS.enforcer.seat === 'sol62' &&
  RS.enforcer2 && RS.enforcer2.seat === 'grok' &&
  RS.alternates.every(a => a.family !== 'minimax' && a.family !== 'meta' && a.seat !== 'sol62'),
  `Resolve Seats panel=${JSON.stringify(RS.judges.map(j => j.seat))}, reserve=${RS.reserve && RS.reserve.seat}, enforcer=${RS.enforcer.seat}, enforcer2=${RS.enforcer2 && RS.enforcer2.seat}, alts=${JSON.stringify(RS.alternates.map(a => a.seat))}`
);

// 1d. D1 Build & C1 Build
const initGuardsMock = {
  topic: S.topic,
  dsys: 'SYSTEM DEFENDER ORACLE',
  csys: 'SYSTEM CHALLENGER PLAIN',
  sheet_req: [],
  sheet_off_url: [],
};
const d1Res = runCodeNode(candMap, 'D1 Build', {
  inputItems: [{ json: initGuardsMock }],
  nodeData: {
    'Init Seats': S,
    'Init with Guards': initGuardsMock,
    'Resolve Seats': RS,
    'D1 Verse Sheet': [],
  },
});
const d1Call = d1Res.out[0].json.call;
const d1HasNoCacheCtrl = !JSON.stringify(d1Call.body).includes('cache_control');
check(
  'S1-8',
  d1Call.fam === 'openrouter' && d1Call.fam_idx === 5 && d1Call.model === 'minimax/minimax-m4' &&
  d1Call.body.model === 'minimax/minimax-m4' && d1Call.body.max_tokens === 131072 &&
  typeof d1Call.body.session_id === 'string' && d1Call.body.session_id.endsWith(':defender') &&
  d1HasNoCacheCtrl,
  `D1 Build routes fam=openrouter (fam_idx=5), model=minimax/minimax-m4, max_tokens=131072, session_id=${d1Call.body.session_id}, cache_control_untouched=${d1HasNoCacheCtrl}`
);

const c1Res = runCodeNode(candMap, 'C1 Build', {
  inputItems: [{ json: { raw: 'Defender opening text.' } }],
  nodeData: {
    'Init Seats': S,
    'Init with Guards': initGuardsMock,
    'Resolve Seats': RS,
    'D1 Extract': { raw: 'Defender opening text.', ok: true },
    'C1 Verse Sheet': [],
  },
});
const c1Call = c1Res.out[0].json.call;
check(
  'S1-9',
  c1Call.fam === 'meta' && c1Call.fam_idx === 8 && c1Call.model === 'meta/muse-spark-2026' && c1Call.body.max_tokens === 131072,
  `C1 Build routes fam=meta (fam_idx=8), model=meta/muse-spark-2026, max_tokens=131072`
);

// 1e. Format Markdown display name check for minimax/minimax-m4
const fmCode = candMap['Format Markdown'].parameters.jsCode;
const mnLine = fmCode.split('\n').find(l => l.startsWith('const MN='));
const MN = vm.runInNewContext(`${mnLine}\nMN;`);
check('S1-10', MN('minimax/minimax-m4') === 'MiniMax M4', `Format Markdown MN('minimax/minimax-m4') === '${MN('minimax/minimax-m4')}'`);

// 1f. Reverse polarity: minimax4 as Challenger (oracle), spark as Defender (plain)
const revBody = {
  topic: 'Did Moses write the Pentateuch?',
  defender: { engine: 'spark', profile: 'plain' },
  challenger: { engine: 'minimax4', profile: 'oracle' },
};
const revInit = runCodeNode(candMap, 'Init Seats', {
  inputItems: [{ json: { src: { body: revBody }, acc: agrObj } }],
  nodeData: { 'Judge Order Read': JUDGE_ORDER, 'Accept Models': MODEL_CONFIG_ROWS },
}).out[0].json;
const revRS = runCodeNode(candMap, 'Resolve Seats', {
  inputItems: [{ json: revInit }],
  nodeData: {
    'Init Seats': revInit,
    'Fetch Models': MODEL_CONFIG_ROWS,
    'Fetch Drift Guards': [{ rule_num: 1, priority: 'CRITICAL', subject: 'Test', rule: 'Test guard' }],
    'Fetch Tensions': [],
  },
}).out[0].json;
check(
  'S1-11',
  revRS.challenger.engine === 'minimax4' && revRS.challenger.fam === 'openrouter' && revRS.challenger.model === 'minimax/minimax-m4' &&
  revRS.enforcer.seat === 'sol62' && revRS.enforcer2.seat === 'grok',
  `Reverse polarity (spark plain vs minimax4 oracle) resolves cleanly (enforcer=${revRS.enforcer.seat}, enforcer2=${revRS.enforcer2.seat})`
);

// ======================== SUITE 2: NEGATIVE CONTROLS & BASE COMPARISON ========================
console.log('\n=== Suite 2: Negative Controls & Base Comparison ===');

function expectThrows(fn, substr) {
  try {
    fn();
    return { threw: false, msg: '(did not throw)' };
  } catch (e) {
    const msg = String(e && e.message || e);
    return { threw: msg.includes(substr), msg };
  }
}

// 2a. Base workflow rejects minimax4 at Init Seats and Resolve Seats
const baseInitMinimax4 = expectThrows(() => runCodeNode(baseMap, 'Init Seats', {
  inputItems: [{ json: { src: { body: reqBody }, acc: agrObj } }],
  nodeData: { 'Judge Order Read': JUDGE_ORDER, 'Accept Models': MODEL_CONFIG_ROWS },
}), 'BB-6997');
check('S2-1', baseInitMinimax4.threw, `Base Init Seats rejects minimax4 with BB-6997: ${baseInitMinimax4.msg.slice(0, 110)}`);

const baseResolveMinimax4 = expectThrows(() => runCodeNode(baseMap, 'Resolve Seats', {
  inputItems: [{ json: S }],
  nodeData: {
    'Init Seats': S,
    'Fetch Models': MODEL_CONFIG_ROWS,
    'Fetch Drift Guards': [],
    'Fetch Tensions': [],
  },
}), 'BB-6997');
check('S2-2', baseResolveMinimax4.threw, `Base Resolve Seats rejects minimax4 with BB-6997: ${baseResolveMinimax4.msg.slice(0, 110)}`);

// 2b. Candidate STILL rejects alt_minimax3, alt_minimax31, generic minimax, and deepseek
for (const [id, eng, side, expectSub] of [
  ['S2-3', 'alt_minimax3', 'defender', 'BB-6997'],
  ['S2-4', 'alt_minimax31', 'challenger', 'BB-6997'],
  ['S2-5', 'minimax', 'defender', 'BB-6997'],
  ['S2-6', 'deepseek', 'defender', 'DeepSeek never debates'],
  ['S2-7', 'deepseek', 'challenger', 'DeepSeek never debates'],
]) {
  const b = {
    topic: 'Test topic',
    defender: side === 'defender' ? { engine: eng, profile: 'oracle' } : { engine: 'spark', profile: 'plain' },
    challenger: side === 'challenger' ? { engine: eng, profile: 'plain' } : { engine: 'spark', profile: 'plain' },
  };
  const r = expectThrows(() => runCodeNode(candMap, 'Init Seats', {
    inputItems: [{ json: { src: { body: b }, acc: agrObj } }],
    nodeData: { 'Judge Order Read': JUDGE_ORDER, 'Accept Models': MODEL_CONFIG_ROWS },
  }), expectSub);
  check(id, r.threw, `Candidate Init Seats blocks ${side}=${eng} (${expectSub}): ${r.msg.slice(0, 100)}`);
}

// 2c. Candidate Resolve Seats STILL blocks a non-minimax4 seat of family 'minimax' (even when paired with minimax4!)
const S_spoofed = JSON.parse(JSON.stringify(S));
S_spoofed.challenger = { engine: 'alt_minimax31', profile: 'plain', fam: 'openrouter', mc_seat: 'alt_minimax31' };
const rResolveLegacyPaired = expectThrows(() => runCodeNode(candMap, 'Resolve Seats', {
  inputItems: [{ json: S_spoofed }],
  nodeData: {
    'Init Seats': S_spoofed,
    'Fetch Models': MODEL_CONFIG_ROWS,
    'Fetch Drift Guards': [],
    'Fetch Tensions': [],
  },
}), 'BB-6997');
check('S2-8', rResolveLegacyPaired.threw, `Candidate Resolve Seats blocks non-minimax4 minimax-family seat even alongside minimax4: ${rResolveLegacyPaired.msg.slice(0, 110)}`);

const S_spoofedSingle = JSON.parse(JSON.stringify(S));
S_spoofedSingle.defender = { engine: 'alt_minimax3', profile: 'oracle', fam: 'openrouter', mc_seat: 'alt_minimax3' };
const rResolveLegacyAlone = expectThrows(() => runCodeNode(candMap, 'Resolve Seats', {
  inputItems: [{ json: S_spoofedSingle }],
  nodeData: {
    'Init Seats': S_spoofedSingle,
    'Fetch Models': MODEL_CONFIG_ROWS,
    'Fetch Drift Guards': [],
    'Fetch Tensions': [],
  },
}), 'BB-6997');
check('S2-9', rResolveLegacyAlone.threw, `Candidate Resolve Seats blocks alt_minimax3 directly: ${rResolveLegacyAlone.msg.slice(0, 110)}`);

// 2d. Non-minimax baseline matchup unchanged (hydrogen oracle vs spark plain)
const baseMatchBody = {
  topic: 'Baseline test topic',
  defender: { engine: 'hydrogen', profile: 'oracle' },
  challenger: { engine: 'spark', profile: 'plain' },
};
const bAcc = runCodeNode(baseMap, 'Accept Build', {
  inputItems: MODEL_CONFIG_ROWS.map(r => ({ json: r })),
  nodeData: { 'Debate Start': { body: baseMatchBody }, 'Judge Order Read': JUDGE_ORDER },
}).out.map(x => x.json.acc.seat);
const cAcc = runCodeNode(candMap, 'Accept Build', {
  inputItems: MODEL_CONFIG_ROWS.map(r => ({ json: r })),
  nodeData: { 'Debate Start': { body: baseMatchBody }, 'Judge Order Read': JUDGE_ORDER },
}).out.map(x => x.json.acc.seat);
check('S2-10', JSON.stringify(bAcc) === JSON.stringify(cAcc), `Non-minimax matchup (hydrogen vs spark) Accept Build seats identical: ${JSON.stringify(cAcc)}`);

console.log(`\nSUMMARY: ${passCount} PASS, ${failCount} FAIL`);
process.exit(failCount === 0 ? 0 : 1);
