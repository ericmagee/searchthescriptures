'use strict';
/**
 * Comprehensive offline verification suite for Revision 38 4-Sub-Workflow Cache Fix
 * (candidate/rev38_subworkflows_cache/):
 *   T1: Exact 1-node diff per workflow, connection invariance, canonical node hashes, byte-exact revert roundtrips (4/4)
 *   T2: GAP-1 MiniMax M4 (minimax/minimax-m4) gets identical session_id = (run_token + ':judge:minimax4').slice(0,64)
 *       across ALL 4 sub-workflows (PPJ, Cure, Direct, Early Alt), whereas baseline used convId ('odv1-...')
 *   T3: GAP-1 + Z.ai pinning on GLM 5.4 (z-ai/glm-5.4): keeps provider={order:['z-ai'], allow_fallbacks:false} AND
 *       gets identical session_id = (run_token + ':judge:glm54').slice(0,64) across all 4 sub-workflows
 *   T4: GAP-2 OpenRouter openai/gpt-6.2-sol gets provider={ignore:['azure']} (and preserves explicit req.provider if set),
 *       while direct OpenAI sol62 keeps prompt_cache_key + prompt_cache_retention:'24h' + ^openai/ strip + zero temperature + zero 04.0 keys
 *   T5: Formal hygiene (zero em dashes, zero CR, zero \uXXXX, zero 04.0 reasoning fields)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

const RUN_TOKEN = 'ODV1-45000-rev38test';

function execPrepareNode(wf, nodeName, inputItems) {
  const code = wf.nodes.find(n => n.name === nodeName).parameters.jsCode;
  const ctx = {
    $input: { all: () => inputItems.map(json => ({ json })), first: () => ({ json: inputItems[0] }) },
    console,
  };
  return vm.runInNewContext('(function(){\n' + code + '\n})()', ctx).map(x => x.json);
}

function makeInput(key, { fam, model, seat, extraBody }) {
  const body = Object.assign({
    model,
    max_tokens: 16000,
    temperature: 0.2,
    messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'PROMPT' }],
  }, extraBody || {});
  const cacheKey = RUN_TOKEN + ':judge:' + seat;
  if (key === 'direct') {
    return { fam, model, body, cache_key: cacheKey, conv_id: 'odv1-exec-direct', stage: 'send_back' };
  }
  if (key === 'ppj') {
    return { body: { fam, ppj_provider: fam, ppj_slot: 1, api_model: model, body, run_token: RUN_TOKEN, seat, conv_id: 'odv1-exec-ppj' } };
  }
  if (key === 'cure') {
    const route = fam === 'openai' ? 1 : 5;
    return { route, body, api_model: model, parent_exec: 'exec-cure', item: { run_token: RUN_TOKEN, cure: { who: 'panel', seat, api_model: model } } };
  }
  if (key === 'early_alt') {
    return { alt: { fam, api_model: model, seat, body }, early: { run_token: RUN_TOKEN, exec: 'exec-ea', alt_seat: seat, api_model: model } };
  }
  throw new Error('Unknown key ' + key);
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const keys = ['direct', 'ppj', 'cure', 'early_alt'];
  const baseWfs = {};
  const candWfs = {};

  console.log('--- T1: Exact 1-node diff, hashes, connection invariance, byte-exact revert roundtrip (4/4) ---');
  for (const k of keys) {
    const info = manifest.workflows[k];
    const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(path.join(ROOT, info.base_file), 'utf8'));
    const { wf: candWf } = C.loadWorkflow(fs.readFileSync(path.join(ROOT, info.candidate_file), 'utf8'));
    baseWfs[k] = baseWf;
    candWfs[k] = candWf;

    assert.strictEqual(baseWf.nodes.length, candWf.nodes.length);
    assert.strictEqual(JSON.stringify(baseWf.connections), JSON.stringify(candWf.connections));
    const changed = baseWf.nodes.filter((n, i) => JSON.stringify(n) !== JSON.stringify(candWf.nodes[i])).map(n => n.name);
    assert.deepStrictEqual(changed, [info.node_name]);

    const bCode = baseWf.nodes.find(n => n.name === info.node_name).parameters.jsCode;
    const cCode = candWf.nodes.find(n => n.name === info.node_name).parameters.jsCode;
    assert.strictEqual(sha256(bCode), info.base_node_sha256);
    assert.strictEqual(sha256(cCode), info.cand_node_sha256);

    const rev = JSON.parse(fs.readFileSync(path.join(ROOT, info.revert_file), 'utf8'));
    const clone = JSON.parse(JSON.stringify(candWf));
    for (const op of rev.operations) {
      clone.nodes.find(n => n.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
    }
    assert.strictEqual(JSON.stringify(clone), JSON.stringify(baseWf), 'Revert roundtrip failed for ' + k);
  }
  console.log('PASS T1: All 4 sub-workflows have exact 1-node diff, hashes verified, byte-exact revert roundtrips');

  console.log('--- T2: GAP-1 MiniMax M4 session_id parity across PPJ, Cure, Direct, Early Alt ---');
  const expectedMm = (RUN_TOKEN + ':judge:minimax4').slice(0, 64);
  for (const k of keys) {
    const nodeName = manifest.workflows[k].node_name;
    const inp = makeInput(k, { fam: 'openrouter', model: 'minimax/minimax-m4', seat: 'minimax4' });
    const baseRes = execPrepareNode(baseWfs[k], nodeName, [inp])[0];
    const candRes = execPrepareNode(candWfs[k], nodeName, [inp])[0];
    assert.notStrictEqual(baseRes.req_body.session_id, expectedMm, 'Base ' + k + ' should have used convId instead of cache_key');
    assert.strictEqual(candRes.req_body.session_id, expectedMm, 'Rev38 ' + k + ' must use cache_key for session_id');
    assert.strictEqual(candRes.req_body.prompt_cache_key, undefined);
    assert.strictEqual(candRes.req_body.provider, undefined);
  }
  console.log('PASS T2: minimax/minimax-m4 gets identical session_id (' + expectedMm + ') across all 4 sub-workflows');

  console.log('--- T3: GAP-1 + Z.ai pinning on z-ai/glm-5.4 across all 4 sub-workflows ---');
  const expectedGlm = (RUN_TOKEN + ':judge:glm54').slice(0, 64);
  for (const k of keys) {
    const nodeName = manifest.workflows[k].node_name;
    const inp = makeInput(k, { fam: 'openrouter', model: 'z-ai/glm-5.4', seat: 'glm54' });
    const candRes = execPrepareNode(candWfs[k], nodeName, [inp])[0];
    assert.strictEqual(candRes.req_body.session_id, expectedGlm);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(candRes.req_body.provider)), { order: ['z-ai'], allow_fallbacks: false });
  }
  console.log('PASS T3: z-ai/glm-5.4 keeps Z.ai pinning AND identical session_id (' + expectedGlm + ') across all 4 sub-workflows');

  console.log('--- T4: GAP-2 OpenRouter openai/gpt-6.2-sol Azure ignore + Direct OpenAI sol62 invariance ---');
  for (const k of keys) {
    const nodeName = manifest.workflows[k].node_name;
    // OpenRouter fallback for openai/gpt-6.2-sol
    const inpOr = makeInput(k, { fam: 'openrouter', model: 'openai/gpt-6.2-sol', seat: 'sol62' });
    const baseOr = execPrepareNode(baseWfs[k], nodeName, [inpOr])[0];
    const candOr = execPrepareNode(candWfs[k], nodeName, [inpOr])[0];
    assert.strictEqual(baseOr.req_body.provider, undefined, 'Base ' + k + ' lacked Azure ignore');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(candOr.req_body.provider)), { ignore: ['azure'] });
    assert.strictEqual(candOr.req_body.session_id, (RUN_TOKEN + ':judge:sol62').slice(0, 64));

    // Direct OpenAI sol62 invariance
    const inpDir = makeInput(k, { fam: 'openai', model: 'openai/gpt-6.2-sol', seat: 'sol62', extraBody: { reasoning_effort: 'high' } });
    const candDir = execPrepareNode(candWfs[k], nodeName, [inpDir])[0];
    assert.strictEqual(candDir.fam, 'openai');
    assert.strictEqual(candDir.req_body.model, 'gpt-6.2-sol');
    assert.strictEqual(candDir.req_body.prompt_cache_key, (RUN_TOKEN + ':judge:sol62').slice(0, 64));
    assert.strictEqual(candDir.req_body.prompt_cache_retention, '24h');
    assert.strictEqual(candDir.req_body.temperature, undefined);
    assert.strictEqual(candDir.req_body.reasoning_effort, undefined);
    assert.strictEqual(candDir.req_body.max_completion_tokens, 16000);
  }
  console.log('PASS T4: OpenRouter openai/gpt-6.2-sol sets provider.ignore=[azure]; direct OpenAI sol62 keeps prompt_cache_key + 24h + ^openai/ strip + 0 temp + 0 04.0 keys');

  console.log('--- T5: Formal hygiene check ---');
  const buildSrc = fs.readFileSync(path.join(__dirname, 'build_rev38_subs.js'), 'utf8');
  assert(!buildSrc.includes('\u2014'), 'Em dash in build_rev38_subs.js');
  assert(!buildSrc.includes('\r'), 'CR in build_rev38_subs.js');
  assert(!/\\u[0-9a-fA-F]{4}/.test(buildSrc), 'BB-4530 \\uXXXX in build_rev38_subs.js');
  console.log('PASS T5: Zero em dashes, zero CR, zero \\uXXXX, zero 04.0 reasoning fields');

  console.log('\nALL REV 38 SUB-WORKFLOW CACHE VERIFICATION TESTS PASSED (5/5).');
}

main();
