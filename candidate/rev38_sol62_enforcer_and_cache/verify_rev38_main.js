'use strict';
/**
 * Comprehensive offline verification suite for Revision 38 Main (REV38-SOL62-ENFORCER-AND-CACHE):
 *   T1: Exact 4/500 node diff, canonical UTF-8 hashes, byte-exact revert roundtrip, Shared Library untouched, formal hygiene
 *   T2: Full VM execution matrix of Accept Build + Init Seats + Resolve Seats:
 *       - hydrogen vs spark  -> enforcer='sol62' (luna freed back to normal judge eligibility)
 *       - sol62 vs spark     -> enforcer='grok', enforcer_barred.seat='sol62'
 *       - chatgpt vs spark   -> enforcer='grok', enforcer_barred.seat='sol62' (family neutrality)
 *       - sol62 vs grok      -> enforcer='neon', enforcer_barred.seat='sol62'
 *       - fail-closed control -> throws naming [sol62, grok, neon]
 *   T3: GAP-3 Judge Contradiction Call openrouter cache_key expression = run_token + ':judge_contradiction'
 *   T4: OpenAI sol62 batch routing & cache key parity via VM on Enforcer Batch Split/Rest Prep & Close Batch Split/Rest Prep
 *   T5: SQL companion sanity checks (zero DELETEs, SET LOCAL truth.session_id = 'Anti_Neon_C1', expected sol62/chatgpt checks)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev35_36_37_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev38.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const OPS_PATH = path.join(__dirname, 'update_workflow_ops_rev38_main.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev38_main.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev38_main.json');
const SQL_APPLY_PATH = path.join(__dirname, 'dash_judge_lineup_rev38.sql');
const SQL_REVERT_PATH = path.join(__dirname, 'revert_dash_judge_lineup_rev38.sql');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function makeModelsFixture(overrides = {}) {
  const rows = [
    { seat: 'grok', provider: 'xai', role: 'engine', api_model: 'x-ai/grok-4.7', max_tokens: 64000, active: true, family: 'xai', jfl_move: true },
    { seat: 'qwen4max', provider: 'qwen', role: 'engine', api_model: 'qwen/qwen4-max', max_tokens: 32768, active: true, family: 'qwen', jfl_move: false },
    { seat: 'hydrogen', provider: 'google', role: 'engine', api_model: 'google/gemini-4-hydrogen', max_tokens: 65536, active: true, family: 'google', jfl_move: false },
    { seat: 'minimax4', provider: 'openrouter', role: 'engine', api_model: 'minimax/minimax-m4', max_tokens: 131072, active: true, family: 'minimax', jfl_move: false },
    { seat: 'glm54', provider: 'openrouter', role: 'engine', api_model: 'z-ai/glm-5.4', max_tokens: 131072, active: true, family: 'zhipu', jfl_move: false },
    { seat: 'sol', provider: 'openai', role: 'engine', api_model: 'openai/gpt-6.1-sol', max_tokens: 64000, active: true, family: 'openai', jfl_move: false },
    { seat: 'sol62', provider: 'openai', role: 'engine', api_model: 'openai/gpt-6.2-sol', max_tokens: 64000, active: true, family: 'openai', jfl_move: false },
    { seat: 'chatgpt', provider: 'openai', role: 'engine', api_model: 'openai/gpt-6', max_tokens: 64000, active: true, family: 'openai', jfl_move: false },
    { seat: 'spark', provider: 'meta', role: 'engine', api_model: 'meta/muse-spark-m', max_tokens: 64000, active: true, family: 'meta', jfl_move: false },
    { seat: 'neon', provider: 'google', role: 'engine', api_model: 'google/gemini-4-neon', max_tokens: 131072, active: true, family: 'google', jfl_move: false },
    { seat: 'argon', provider: 'google', role: 'engine', api_model: 'google/gemini-3.8-argon', max_tokens: 65536, active: true, family: 'google', jfl_move: false },
    { seat: 'luna', provider: 'openai', role: 'engine', api_model: 'openai/gpt-6-luna', max_tokens: 64000, active: true, family: 'openai', jfl_move: false },
    { seat: 'opus', provider: 'anthropic', role: 'engine', api_model: 'anthropic/claude-opus-4.8', max_tokens: 64000, active: true, family: 'anthropic', jfl_move: false },
    { seat: 'sonnet', provider: 'anthropic', role: 'engine', api_model: 'anthropic/claude-sonnet-4.8', max_tokens: 64000, active: true, family: 'anthropic', jfl_move: false },
    { seat: 'claude_synthesis', provider: 'anthropic', role: 'engine', api_model: 'anthropic/claude-opus-4.8', max_tokens: 64000, active: true, family: 'anthropic', jfl_move: false },
    { seat: 'deepseek_debate', provider: 'deepseek', role: 'engine', api_model: 'deepseek-flash', max_tokens: 64000, active: true, family: 'deepseek', jfl_move: false },
  ];
  return rows.map(r => (overrides[r.seat] ? { ...r, ...overrides[r.seat] } : r));
}

const JUDGE_ORDER_V12 = {
  version: 12,
  panel: ['grok', 'qwen4max', 'hydrogen', 'minimax4', 'glm54'],
  alternate: ['sol', 'sol62', 'chatgpt', 'spark', 'neon', 'argon', 'opus', 'sonnet'],
};

function runCodeNode(wf, nodeName, nodesMock, inputItems) {
  const code = wf.nodes.find(x => x.name === nodeName).parameters.jsCode;
  const libJs = wf.nodes.find(x => x.name === 'Shared Library').parameters.jsCode;
  const customData = {};
  const ctx = {
    $: (name) => {
      if (name === 'Shared Library') {
        return {
          params: { jsCode: libJs },
          first: () => ({ json: {} }),
          isExecuted: true,
        };
      }
      const entry = nodesMock[name];
      if (!entry) return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
      const arr = Array.isArray(entry.all) ? entry.all : [entry.first];
      return {
        isExecuted: entry.isExecuted !== false,
        first: () => ({ json: entry.first !== undefined ? entry.first : arr[0] }),
        all: () => arr.map(j => ({ json: j })),
      };
    },
    $input: {
      first: () => ({ json: inputItems[0] }),
      all: () => inputItems.map(j => ({ json: j })),
    },
    $execution: {
      id: '45000',
      customData: {
        set: (k, v) => { customData[k] = v; },
        get: (k) => customData[k],
      },
    },
    console,
    Date,
    Math,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    RegExp,
    Error,
    Proxy,
  };
  const out = vm.runInNewContext('(function(){\n' + code + '\n})()', ctx);
  return { items: Array.from(out, x => JSON.parse(JSON.stringify(x.json))), customData };
}

function runSeatPipeline(wf, defEngine, chEngine, modelOverrides = {}) {
  const models = makeModelsFixture(modelOverrides);
  const body = {
    topic: 'Test topic for Rev 38 verification',
    defender: { engine: defEngine, profile: 'oracle' },
    challenger: { engine: chEngine, profile: 'plain' },
    lazy_accept: false,
  };
  const acceptRes = runCodeNode(wf, 'Accept Build', {
    'Debate Start': { isExecuted: true, first: body },
    'Dry Run Config': { isExecuted: false },
    'Judge Order Read': { isExecuted: true, first: JUDGE_ORDER_V12 },
  }, models);

  const askedSeats = acceptRes.items.map(x => x.acc.seat);
  const agrSeats = JUDGE_ORDER_V12.panel.concat(JUDGE_ORDER_V12.alternate).map(s => ({
    seat: s,
    placed: true,
    status: 'AGREE',
  }));

  const initRes = runCodeNode(wf, 'Init Seats', {
    'Judge Order Read': { isExecuted: true, first: JUDGE_ORDER_V12 },
    'Accept Models': { isExecuted: true, all: models },
  }, [{ acc: { seats: agrSeats }, src: body }]);

  const initOut = initRes.items[0];
  const resolveRes = runCodeNode(wf, 'Resolve Seats', {
    'Init Seats': { isExecuted: true, first: initOut },
    'Fetch Models': { isExecuted: true, all: models },
    'Fetch Drift Guards': { isExecuted: true, all: [{ rule_num: 1, priority: 'CRITICAL', subject: 'test', rule: 'guard text' }] },
    'Fetch Tensions': { isExecuted: true, all: [] },
  }, [initOut]);

  return {
    askedSeats,
    initOut,
    resolveOut: resolveRes.items[0],
    resolveCustomData: resolveRes.customData,
  };
}

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: candWf } = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  // T1: Exact 4/500 diff, hashes, revert roundtrip, Shared Library untouched, hygiene
  console.log('--- T1: Exact 4/500 node diff, canonical UTF-8 hashes, revert roundtrip, hygiene ---');
  assert.strictEqual(baseWf.nodes.length, 500);
  assert.strictEqual(candWf.nodes.length, 500);
  const changed = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    if (JSON.stringify(baseWf.nodes[i]) !== JSON.stringify(candWf.nodes[i])) {
      changed.push(baseWf.nodes[i].name);
    }
  }
  assert.deepStrictEqual(changed.sort(), ['Accept Build', 'Init Seats', 'Judge Contradiction Call openrouter', 'Resolve Seats']);
  assert.deepStrictEqual(changed.sort(), manifest.nodes_changed.slice().sort());
  assert.strictEqual(JSON.stringify(baseWf.connections), JSON.stringify(candWf.connections));

  for (const name of changed) {
    const b = baseWf.nodes.find(x => x.name === name);
    const c = candWf.nodes.find(x => x.name === name);
    const isCode = b.parameters && typeof b.parameters.jsCode === 'string';
    const bs = isCode ? b.parameters.jsCode : JSON.stringify(b.parameters);
    const cs = isCode ? c.parameters.jsCode : JSON.stringify(c.parameters);
    assert.strictEqual(manifest.node_hashes[name].base_sha256, sha256(bs));
    assert.strictEqual(manifest.node_hashes[name].cand_sha256, sha256(cs));
    assert(!cs.includes('\u2014'), 'Em dash found in candidate node ' + name);
  }

  const patchObj = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  for (const op of patchObj.ops) {
    assert(!op.replace.includes('\u2014'), 'Em dash in ' + op.id);
    assert(!op.replace.includes('\r'), 'CR in ' + op.id);
    assert(!/\\u[0-9a-fA-F]{4}/.test(op.replace), 'BB-4530 \\uXXXX in ' + op.id);
    assert(!/\b(reasoning_effort|thinking_budget|include_reasoning|thinkingConfig|thinkingBudget)\b/i.test(op.replace), '04.0 reasoning field in ' + op.id);
  }

  const rev = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  const fwd = JSON.parse(fs.readFileSync(OPS_PATH, 'utf8'));
  assert.strictEqual(fwd.operations.length, 4);
  assert.strictEqual(rev.operations.length, 4);
  const clone = JSON.parse(JSON.stringify(candWf));
  for (const op of rev.operations) {
    clone.nodes.find(x => x.id === op.nodeId).parameters = JSON.parse(JSON.stringify(op.updates.parameters));
  }
  assert.strictEqual(JSON.stringify(clone), JSON.stringify(baseWf), 'Revert roundtrip failed');
  console.log('PASS T1: 4/500 nodes modified, canonical UTF-8 hashes verified, revert roundtrip byte-exact, hygiene clean');

  // T2: Enforcer selection & fallback matrix across Accept Build, Init Seats, Resolve Seats
  console.log('--- T2: Enforcer selection & fallback matrix (hydrogen vs spark, sol62 vs spark, chatgpt vs spark, sol62 vs grok, fail-closed) ---');
  const baseHvsS = runSeatPipeline(baseWf, 'hydrogen', 'spark');
  assert.strictEqual(baseHvsS.resolveOut.enforcer.seat, 'luna', 'Base hydrogen vs spark must pick luna');
  assert(baseHvsS.askedSeats.includes('sol62'), 'Base Accept Build asks sol62 when luna is enforcer');

  const candHvsS = runSeatPipeline(candWf, 'hydrogen', 'spark');
  assert.strictEqual(candHvsS.resolveOut.enforcer.seat, 'sol62', 'Rev38 hydrogen vs spark must pick sol62');
  assert.strictEqual(candHvsS.resolveOut.enforcer.fam, 'openai');
  assert.strictEqual(candHvsS.resolveOut.enforcer.api_model, 'openai/gpt-6.2-sol');
  assert.strictEqual(candHvsS.resolveOut.enforcer.max_tokens, 64000);
  assert.strictEqual(candHvsS.resolveOut.enforcer_barred, undefined, 'No enforcer_barred when sol62 is chosen');
  assert(!candHvsS.askedSeats.includes('sol62'), 'Rev38 Accept Build excludes sol62 when sol62 is enforcer');
  assert(!candHvsS.initOut.panel_order.includes('sol62'), 'sol62 excluded from panel_order');
  assert.notStrictEqual(candHvsS.initOut.panel_reserve, 'sol62', 'sol62 excluded from panel_reserve');
  assert(!candHvsS.initOut.alt_order.includes('sol62'), 'sol62 excluded from alt_order');
  assert.notStrictEqual(candHvsS.initOut.single_judge, 'sol62', 'sol62 excluded from single_judge');
  const sol62Drop = candHvsS.initOut.seat_left_out.find(x => x.seat === 'sol62');
  assert(sol62Drop && sol62Drop.reason === 'is the enforcer seat', 'seat_left_out must record sol62 is the enforcer seat');
  assert.strictEqual(candHvsS.initOut.panel_reserve, 'sol', 'With sol62 as enforcer, sol becomes unseen-family reserve in hydrogen vs spark');

  const candSol62vsSpark = runSeatPipeline(candWf, 'sol62', 'spark');
  assert.strictEqual(candSol62vsSpark.resolveOut.enforcer.seat, 'grok', 'sol62 vs spark must fall back to grok');
  assert.strictEqual(candSol62vsSpark.resolveOut.enforcer.fam, 'grok');
  assert(!candSol62vsSpark.askedSeats.includes('grok'), 'Accept Build excludes fallback enforcer grok');
  assert(candSol62vsSpark.resolveOut.enforcer_barred, 'enforcer_barred must be populated on fallback');
  assert.strictEqual(candSol62vsSpark.resolveOut.enforcer_barred.seat, 'sol62');
  assert(/sol62: is of family openai/.test(candSol62vsSpark.resolveOut.enforcer_barred.why));
  assert.strictEqual(candSol62vsSpark.resolveCustomData.enforcer_seat, 'grok');

  const candChatgptvsSpark = runSeatPipeline(candWf, 'chatgpt', 'spark');
  assert.strictEqual(candChatgptvsSpark.resolveOut.enforcer.seat, 'grok', 'chatgpt (openai) vs spark must also fall back to grok');
  assert.strictEqual(candChatgptvsSpark.resolveOut.enforcer_barred.seat, 'sol62');

  const candSol62vsGrok = runSeatPipeline(candWf, 'sol62', 'grok');
  assert.strictEqual(candSol62vsGrok.resolveOut.enforcer.seat, 'neon', 'sol62 vs grok must fall back to neon');
  assert.strictEqual(candSol62vsGrok.resolveOut.enforcer.fam, 'gemini');
  assert(!candSol62vsGrok.askedSeats.includes('neon'), 'Accept Build excludes fallback enforcer neon');
  assert.strictEqual(candSol62vsGrok.resolveOut.enforcer_barred.seat, 'sol62');
  assert(/sol62:.*grok:/.test(candSol62vsGrok.resolveOut.enforcer_barred.why));

  // Negative fail-closed control: sol62 missing max_tokens AND grok vs hydrogen debates both xai and google
  assert.throws(() => {
    runSeatPipeline(candWf, 'grok', 'hydrogen', { sol62: { max_tokens: 0 } });
  }, /ENFORCER: no active non-debating enforcer seat in \[sol62, grok, neon\]/);
  console.log('PASS T2: Accept Build / Init Seats / Resolve Seats matrix passed all 5 scenarios including family-neutrality and fail-closed error');

  // T3: GAP-3 Judge Contradiction Call openrouter cache_key
  console.log('--- T3: GAP-3 Judge Contradiction Call openrouter cache_key isolation ---');
  const baseJC = baseWf.nodes.find(x => x.name === 'Judge Contradiction Call openrouter');
  const candJC = candWf.nodes.find(x => x.name === 'Judge Contradiction Call openrouter');
  const baseCkExpr = baseJC.parameters.workflowInputs.value.cache_key;
  const candCkExpr = candJC.parameters.workflowInputs.value.cache_key;
  assert(baseCkExpr.includes("':enforcer'"), 'Base Judge Contradiction must reproduce :enforcer collision');
  assert(candCkExpr.includes("':judge_contradiction'"), 'Rev38 Judge Contradiction must use :judge_contradiction');
  assert(!candCkExpr.includes("':enforcer'"), 'Rev38 Judge Contradiction must not reference :enforcer');
  const exprBody = candCkExpr.replace(/^=\{\{\s*/, '').replace(/\s*\}\}$/, '');
  const evaluatedCk = vm.runInNewContext(exprBody, {
    $json: { run_token: 'ODV1-45000-abcd1234' },
    $: () => ({ first: () => ({ json: { run_token: 'ODV1-45000-abcd1234' } }) }),
  });
  assert.strictEqual(evaluatedCk, 'ODV1-45000-abcd1234:judge_contradiction');
  console.log('PASS T3: Judge Contradiction cache_key expression evaluates cleanly to', evaluatedCk);

  // T4: OpenAI batch routing & cache key verification on Enforcer Batch & Close Batch nodes
  console.log('--- T4: OpenAI Enforcer Batch & Close Batch direct routing + prompt_cache_key + 24h retention ---');
  const longTok = 'ODV1-45000-sol62test';
  const rsSol62 = {
    run_token: longTok,
    enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 64000 },
  };
  const dummyMsgs = (txt) => ([
    { role: 'system', content: 'STATIC_SYS' },
    { role: 'user', content: txt },
  ]);

  const ebItems = [
    { bt: 'E', k: 0, body: { model: 'openai/gpt-6.2-sol', max_tokens: 64000, messages: dummyMsgs('E item 0') } },
    { bt: 'J', k: 0, body: { model: 'openai/gpt-6.2-sol', max_tokens: 64000, messages: dummyMsgs('[THE ROUNDS IN FULL: 10 characters, md5 12345678; the same in every call of this run]\n\nCheck J item 0') } },
    { bt: 'J', k: 1, body: { model: 'openai/gpt-6.2-sol', max_tokens: 64000, messages: dummyMsgs('[THE ROUNDS IN FULL: 10 characters, md5 12345678; the same in every call of this run]\n\nCheck J item 1') } },
  ];
  const ebSplit = runCodeNode(candWf, 'Enforcer Batch Split', {
    'Resolve Seats': { isExecuted: true, first: rsSol62 },
    'Init Seats': { isExecuted: true, first: { run_token: longTok } },
    'Judge Enforcer Build': { isExecuted: true, first: { rounds516: '0123456789' } },
  }, ebItems).items[0];
  assert.strictEqual(ebSplit.fam, 'openai');
  assert.strictEqual(ebSplit.cache_key, longTok + ':enforcer');

  const ebRest = runCodeNode(candWf, 'Enforcer Batch Rest Prep', {
    'Enforcer Group Batch Build': { isExecuted: true, all: ebItems },
    'Resolve Seats': { isExecuted: true, first: rsSol62 },
    'Init Seats': { isExecuted: true, first: { run_token: longTok } },
    'Judge Enforcer Build': { isExecuted: true, first: { rounds516: '0123456789' } },
  }, ebItems).items;
  assert.strictEqual(ebRest.length, 2);
  for (const r of ebRest) {
    assert.strictEqual(r.route_idx, 0, 'Enforcer Batch Rest Prep must route openai to route_idx 0');
    assert.strictEqual(r.req_body.model, 'gpt-6.2-sol', 'Must strip openai/ prefix');
    assert.strictEqual(r.req_body.max_completion_tokens, 64000);
    assert.strictEqual(r.req_body.temperature, undefined, 'Must omit temperature on OpenAI reasoning model');
    assert.strictEqual(r.req_body.prompt_cache_retention, '24h');
    assert.strictEqual(r.req_body.prompt_cache_key, (longTok + (r.bt === 'E' ? ':enf_e' : ':enforcer')).slice(0, 64));
  }

  const cecItems = [
    { side: 'DEFENDER', copy: 1, body: { model: 'openai/gpt-6.2-sol', max_tokens: 64000, temperature: 0, messages: dummyMsgs('Close D') } },
    { side: 'DEFENDER', copy: 2, body: null },
    { side: 'CHALLENGER', copy: 1, body: { model: 'openai/gpt-6.2-sol', max_tokens: 64000, temperature: 0.6, messages: dummyMsgs('Close C') } },
  ];
  const acxItems = [
    { body: { model: 'openai/gpt-6.2-sol', max_tokens: 64000, messages: dummyMsgs('ACX 0') } },
  ];
  const cbGroup = [
    { bt: 'C', k: 0 },
    { bt: 'C', k: 1 },
    { bt: 'C', k: 2 },
    { bt: 'S', k: 0 },
  ];
  const cbSplit = runCodeNode(candWf, 'Close Batch Split', {
    'Close Enforcer Build': { isExecuted: true, all: cecItems },
    'Assume Check Build': { isExecuted: true, all: acxItems },
    'Resolve Seats': { isExecuted: true, first: rsSol62 },
    'Init Seats': { isExecuted: true, first: { run_token: longTok } },
  }, cbGroup).items;
  assert.deepStrictEqual(cbSplit.map(x => x.cache_key), [longTok + ':close_d', longTok + ':close_c']);

  const cbRest = runCodeNode(candWf, 'Close Batch Rest Prep', {
    'Close Group Batch Build': { isExecuted: true, all: cbGroup },
    'Close Batch Split': { isExecuted: true, all: cbSplit },
    'Close Enforcer Build': { isExecuted: true, all: cecItems },
    'Assume Check Build': { isExecuted: true, all: acxItems },
    'Resolve Seats': { isExecuted: true, first: rsSol62 },
    'Init Seats': { isExecuted: true, first: { run_token: longTok } },
  }, cbGroup).items;
  assert.strictEqual(cbRest.length, 2);
  assert.deepStrictEqual(cbRest.map(x => x.req_body.prompt_cache_key), [longTok + ':close_d', longTok + ':acx']);
  for (const r of cbRest) {
    assert.strictEqual(r.route_idx, 0);
    assert.strictEqual(r.req_body.model, 'gpt-6.2-sol');
    assert.strictEqual(r.req_body.max_completion_tokens, 64000);
    assert.strictEqual(r.req_body.temperature, undefined);
    assert.strictEqual(r.req_body.prompt_cache_retention, '24h');
  }
  console.log('PASS T4: Enforcer Batch & Close Batch OpenAI routing, ^openai/ strip, prompt_cache_key, and 24h retention verified in VM');

  // T5: SQL companion sanity check
  console.log('--- T5: SQL companion files check (zero DELETE, SET LOCAL, prioritize sol62) ---');
  const sqlApply = fs.readFileSync(SQL_APPLY_PATH, 'utf8');
  const sqlRevert = fs.readFileSync(SQL_REVERT_PATH, 'utf8');
  for (const [label, sql] of [['dash_judge_lineup_rev38.sql', sqlApply], ['revert_dash_judge_lineup_rev38.sql', sqlRevert]]) {
    assert(!/\bDELETE\s+FROM\b/i.test(sql), label + ' must contain zero DELETE statements');
    assert(/SET\s+LOCAL\s+truth\.session_id\s*=\s*'Anti_Neon_C1'/i.test(sql), label + ' must set LOCAL truth.session_id');
    assert(!sql.includes('\u2014'), label + ' must contain zero em dashes');
  }
  assert(sqlApply.includes("ARRAY['sol62','grok','neon']"), 'apply SQL must use sol62 -> grok -> neon');
  assert(sqlApply.includes("WHERE seat IN ('sol62', 'grok', 'neon')"), 'apply SQL prior-state check must validate sol62, grok, neon');
  assert(sqlRevert.includes("ARRAY['luna','grok','neon']"), 'revert SQL must restore luna -> grok -> neon');
  console.log('PASS T5: Both SQL files verified (zero DELETE, SET LOCAL truth.session_id, clean assertions)');

  console.log('\nALL REV 38 MAIN VERIFICATION TESTS PASSED (5/5).');
}

main();
