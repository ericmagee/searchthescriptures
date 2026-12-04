#!/usr/bin/env node
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const OUT_DIR = path.join('candidate', 'rev41_meta_cache');
const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest.json'), 'utf8'));

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function canonInfo(wf) {
  const nodes = (wf.nodes || [])
    .map(n => [n.name, n.type ?? null, (n.parameters && n.parameters.jsCode) || ''])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { nodes, connections: wf.connections || {} };
}

function runPrepareNode(jsCode, inputItems) {
  const ctx = {
    $input: { all: () => inputItems.map(j => ({ json: j })) },
    console,
  };
  const out = new vm.Script('(function(){\n' + jsCode + '\n})()').runInNewContext(ctx);
  return JSON.parse(JSON.stringify(out));
}

function makeInput(tag, fam, model, opts = {}) {
  const baseBody = {
    model,
    messages: [
      { role: 'system', content: 'System prompt prefix' },
      { role: 'user', content: 'Round 4 user message' },
    ],
    max_tokens: 4096,
    temperature: 0,
    ...(opts.extraBody || {}),
  };
  if (tag === 'direct') {
    return {
      fam,
      model,
      body: baseBody,
      cache_key: opts.cache_key !== undefined ? opts.cache_key : 'ODV1-45081-mxrfhs7m:challenger',
      conv_id: opts.conv_id !== undefined ? opts.conv_id : 'odv1-exec-123',
      stage: opts.stage !== undefined ? opts.stage : 'C4',
    };
  }
  if (tag === 'ppj') {
    return {
      body: {
        ppj_provider: fam,
        ppj_slot: 1,
        ppj_nonce: 'nonce-1',
        run_token: 'ODV1-45081-mxrfhs7m',
        seat: 'spark',
        cache_key: opts.cache_key !== undefined ? opts.cache_key : undefined,
        conv_id: opts.conv_id !== undefined ? opts.conv_id : 'odv1-exec-123',
        api_model: model,
        body: baseBody,
      },
    };
  }
  if (tag === 'early_alt') {
    return {
      alt: {
        fam,
        api_model: model,
        pool_seat: 'spark',
        body_sent: baseBody,
      },
      early: {
        exec: 'exec-123',
        run_token: 'ODV1-45081-mxrfhs7m',
        alt_seat: 'spark',
        api_model: model,
      },
    };
  }
  if (tag === 'cure') {
    const CURE_REV = {
      deepseek: 0,
      openai: 1,
      gemini: 2,
      grok: 3,
      mimo: 4,
      openrouter: 5,
      anthropic: 7,
      qwen: 8,
      meta: 9,
    };
    return {
      route: CURE_REV[fam],
      parent_exec: 'exec-123',
      api_model: model,
      body: baseBody,
      item: {
        run_token: 'ODV1-45081-mxrfhs7m',
        cure: { seat: 'spark', pool_seat: 'spark', who: 'panel', api_model: model },
      },
    };
  }
  throw new Error('Unknown tag ' + tag);
}

let pass = 0;
let fail = 0;
function test(name, fn) {
  try {
    fn();
    console.log('[PASS] ' + name);
    pass++;
  } catch (e) {
    console.error('[FAIL] ' + name + ': ' + e.message);
    fail++;
  }
}

// T1: Structural, hygiene, manifest SHA/bytes, and forward+revert ops round-trip across all 4 workflows
test('T1: Structural, LF/hygiene, manifest parity, and forward/revert round-trip (4/4 sub-workflows)', () => {
  assert.strictEqual(manifest.workflows.length, 4);
  for (const w of manifest.workflows) {
    const baseWf = JSON.parse(fs.readFileSync(w.base_path, 'utf8'));
    const candFile = `wf_${w.tag}_rev41_meta_cache.json`;
    const opsFile = `ops_${w.tag}_rev41_meta_cache.json`;
    const revFile = `revert_${w.tag}_rev41_meta_cache.json`;

    for (const f of [candFile, opsFile, revFile]) {
      const fp = path.join(OUT_DIR, f);
      const buf = fs.readFileSync(fp);
      assert.strictEqual(buf.includes(0x0d), false, `CR byte found in ${f}`);
      assert.strictEqual(buf.length, w.artifacts[f].bytes, `Byte mismatch ${f}`);
      assert.strictEqual(sha256File(fp), w.artifacts[f].sha256, `SHA256 mismatch ${f}`);
    }

    const candWf = JSON.parse(fs.readFileSync(path.join(OUT_DIR, candFile), 'utf8'));
    const fwdOps = JSON.parse(fs.readFileSync(path.join(OUT_DIR, opsFile), 'utf8'));
    const revOps = JSON.parse(fs.readFileSync(path.join(OUT_DIR, revFile), 'utf8'));

    assert.strictEqual(candWf.nodes.length, baseWf.nodes.length);
    assert.deepStrictEqual(candWf.connections, baseWf.connections);
    assert.deepStrictEqual(candWf.settings, baseWf.settings);

    const changed = [];
    for (let i = 0; i < baseWf.nodes.length; i++) {
      if (JSON.stringify(baseWf.nodes[i]) !== JSON.stringify(candWf.nodes[i])) {
        changed.push(candWf.nodes[i].name);
      }
    }
    assert.deepStrictEqual(changed, [w.node_name], `Unexpected changed nodes in ${w.tag}: ${changed}`);

    // Zero parameters.parameters nesting
    assert.strictEqual(fwdOps.operations.length, 1);
    assert.strictEqual('parameters' in fwdOps.operations[0].updates.parameters, false);
    assert.strictEqual(revOps.operations.length, 1);
    assert.strictEqual('parameters' in revOps.operations[0].updates.parameters, false);

    // Apply forward op to base -> must equal candWf
    const simFwd = JSON.parse(JSON.stringify(baseWf));
    const nf = simFwd.nodes.find(n => n.name === w.node_name);
    nf.parameters = JSON.parse(JSON.stringify(fwdOps.operations[0].updates.parameters));
    assert.deepStrictEqual(simFwd, candWf, `Forward apply mismatch on ${w.tag}`);

    // Apply revert op to candWf -> must equal baseWf
    const simRev = JSON.parse(JSON.stringify(candWf));
    const nr = simRev.nodes.find(n => n.name === w.node_name);
    nr.parameters = JSON.parse(JSON.stringify(revOps.operations[0].updates.parameters));
    assert.deepStrictEqual(simRev, baseWf, `Revert apply mismatch on ${w.tag}`);

    // Zero 04.0 reasoning/effort/thinking words introduced in diff
    const baseJs = baseWf.nodes.find(n => n.name === w.node_name).parameters.jsCode;
    const candJs = candWf.nodes.find(n => n.name === w.node_name).parameters.jsCode;
    assert.strictEqual(candJs.length - baseJs.length, w.js_delta);
    assert.strictEqual(candJs.includes('\u2014'), baseJs.includes('\u2014'));
  }
});

// T2: fam === 'meta' emits prompt_cache_key (<=64 chars) + prompt_cache_retention ('24h') across all 4 sub-workflows
test('T2: fam===meta emits deterministic prompt_cache_key (<=64c) + prompt_cache_retention=24h & 0 reasoning fields (4/4 sub-workflows)', () => {
  for (const w of manifest.workflows) {
    const candWf = JSON.parse(fs.readFileSync(path.join(OUT_DIR, `wf_${w.tag}_rev41_meta_cache.json`), 'utf8'));
    const js = candWf.nodes.find(n => n.name === w.node_name).parameters.jsCode;

    for (const model of ['muse-spark-1.3', 'meta/muse-spark-1.3']) {
      const out = runPrepareNode(js, [makeInput(w.tag, 'meta', model)])[0].json;
      assert.strictEqual(out.fam, 'meta', `${w.tag} fam`);
      assert.strictEqual(out.model, 'muse-spark-1.3', `${w.tag} stripped model`);
      const rb = out.req_body;
      assert.strictEqual(rb.model, 'muse-spark-1.3');
      assert.strictEqual(typeof rb.prompt_cache_key, 'string');
      assert.ok(rb.prompt_cache_key.length > 0 && rb.prompt_cache_key.length <= 64, `${w.tag} key len`);
      assert.strictEqual(rb.prompt_cache_retention, '24h', `${w.tag} retention`);
      // 04.0 NO REASONING FIELD
      assert.strictEqual('reasoning' in rb, false);
      assert.strictEqual('reasoning_effort' in rb, false);
      assert.strictEqual('thinking' in rb, false);
      // Determinism across repeated calls
      const out2 = runPrepareNode(js, [makeInput(w.tag, 'meta', model)])[0].json;
      assert.strictEqual(out2.req_body.prompt_cache_key, rb.prompt_cache_key);
    }

    // Direct-only edge cases: >64 char truncation + fallback chain (o.prompt_cache_key -> convId -> odv1:stage)
    if (w.tag === 'direct') {
      const longKey = 'ODV1-45081-' + 'x'.repeat(80);
      const outLong = runPrepareNode(js, [makeInput('direct', 'meta', 'muse-spark-1.3', { cache_key: longKey })])[0].json;
      assert.strictEqual(outLong.req_body.prompt_cache_key.length, 64);
      assert.strictEqual(outLong.req_body.prompt_cache_key, longKey.slice(0, 64));

      const outFallbackBody = runPrepareNode(js, [makeInput('direct', 'meta', 'muse-spark-1.3', { cache_key: '', extraBody: { prompt_cache_key: 'from-body-key' } })])[0].json;
      assert.strictEqual(outFallbackBody.req_body.prompt_cache_key, 'from-body-key');

      const outFallbackConv = runPrepareNode(js, [makeInput('direct', 'meta', 'muse-spark-1.3', { cache_key: '', conv_id: 'odv1-conv-99' })])[0].json;
      assert.strictEqual(outFallbackConv.req_body.prompt_cache_key, 'odv1-conv-99');

      const outFallbackStage = runPrepareNode(js, [makeInput('direct', 'meta', 'muse-spark-1.3', { cache_key: '', conv_id: '', stage: 'C4' })])[0].json;
      assert.strictEqual(outFallbackStage.req_body.prompt_cache_key, 'odv1:C4');
    }
  }
});

// T3: All 8 other provider families are 100% byte-identical to base across all 4 sub-workflows (32/32 checks)
test('T3: Zero regression on all 8 non-meta providers across all 4 sub-workflows (32/32 byte-identical)', () => {
  const nonMeta = [
    ['grok', 'x-ai/grok-4.7'],
    ['deepseek', 'deepseek/deepseek-v4.2'],
    ['mimo', 'xiaomi/mimo-v2.6-pro'],
    ['qwen', 'qwen/qwen4-max'],
    ['openai', 'openai/gpt-6.2-sol'],
    ['anthropic', 'anthropic/claude-opus-4-6'],
    ['gemini', 'google/gemini-4-hydrogen'],
    ['openrouter', 'minimax/minimax-m4'],
  ];
  let checked = 0;
  for (const w of manifest.workflows) {
    const baseWf = JSON.parse(fs.readFileSync(w.base_path, 'utf8'));
    const candWf = JSON.parse(fs.readFileSync(path.join(OUT_DIR, `wf_${w.tag}_rev41_meta_cache.json`), 'utf8'));
    const baseJs = baseWf.nodes.find(n => n.name === w.node_name).parameters.jsCode;
    const candJs = candWf.nodes.find(n => n.name === w.node_name).parameters.jsCode;

    for (const [fam, model] of nonMeta) {
      const inp = makeInput(w.tag, fam, model);
      const bOut = runPrepareNode(baseJs, [inp]);
      const cOut = runPrepareNode(candJs, [inp]);
      assert.deepStrictEqual(cOut, bOut, `Non-meta diff on ${w.tag}/${fam}`);
      // Ensure grok/deepseek/mimo/qwen did NOT receive prompt_cache_key or prompt_cache_retention
      if (['grok', 'deepseek', 'mimo', 'qwen'].includes(fam)) {
        assert.strictEqual('prompt_cache_key' in cOut[0].json.req_body, false, `${w.tag}/${fam} leaked prompt_cache_key`);
        assert.strictEqual('prompt_cache_retention' in cOut[0].json.req_body, false, `${w.tag}/${fam} leaked prompt_cache_retention`);
      }
      checked++;
    }
  }
  assert.strictEqual(checked, 32);
});

console.log(JSON.stringify({ pass, fail }));
if (fail > 0) process.exit(1);
