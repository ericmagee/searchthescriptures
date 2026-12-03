'use strict';
/**
 * Comprehensive offline verification suite for Revision 37 (REV37-COST-CAPTURE-COMPLETE):
 *   T1: Exact 6 modified + 1 added node (499 -> 500), connection diff, canonical hashes, byte-exact revert roundtrip
 *   T2: Known-bad 1 (Cure & FUM forward-carry): 3 Panel Cure + 2 Alternate Cure + FUM follow-up captured via __cc_carried
 *       even when Rev 32 Panel Failure Note wiring breaks $('Panel Cure Call ...') & $('Alternate Cure Call ...'),
 *       while cure.skip === true emits 0 entries and direct-lookup + carried dedupe produces 0 duplicates
 *   T3: Known-bad 2 (Multi-pass R2 Child opus + sonnet): 2 sequential Pass Accumulate passes through Alternate Merge ->
 *       Panel Done -> Panel Tokens capture BOTH passes' R2 nodes via __a379_passes even when $('Pass Accumulate').all(0,r) returns 0
 *   T4: Known-bad 3 (Run 44708 ea_id35 unbilled + matched dedupe): real inputs/run_44708/ppj_ea_errs.json ea[0]
 *       (reply.id === undefined, responseId + usageMetadata 195462/66124/11872):
 *       (a) unmatched -> 1 gemini entry (i=195462, o=77996, cr=0);
 *       (b) matched by Early Alternate Reply with same responseId -> strictly 1 entry (not 2)
 *   T5: Known-good (Rev 32 49 baseline calls): existing 49 call_costs from inputs/run_44708/debate_result.json remain unchanged
 *   T6: Formal hygiene (zero U+2014, zero CR, zero \uXXXX, zero 04.0 reasoning fields)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev37.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev37.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev37_main.json');
const DR_44708 = path.join(ROOT, 'inputs', 'run_44708', 'debate_result.json');
const EA_44708 = path.join(ROOT, 'inputs', 'run_44708', 'ppj_ea_errs.json');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function runPanelTokens(wf, { nodes, inputItems }) {
  const sl = wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const src = C.rebuildIndexed(sl, 'Panel Tokens').S;
  const $ = (name) => {
    const entry = nodes[name];
    if (!entry) return { isExecuted: false, all: () => [], first: () => undefined };
    if (entry.throws) {
      return {
        get isExecuted() { throw new Error('Simulated Rev 32 PFN branch error on ' + name); },
        all: () => { throw new Error('Simulated Rev 32 PFN branch error on ' + name); },
        first: () => { throw new Error('Simulated Rev 32 PFN branch error on ' + name); },
      };
    }
    return {
      isExecuted: entry.isExecuted !== false,
      all: (outIdx, runIdx) => {
        if (entry.runs) return (entry.runs[runIdx || 0] || []).map(json => ({ json }));
        return (entry.items || []).map(json => ({ json }));
      },
      first: () => (entry.items && entry.items[0] ? { json: entry.items[0] } : undefined),
    };
  };
  const $input = {
    all: () => (inputItems || [{}]).map(json => ({ json })),
    first: () => ({ json: (inputItems && inputItems[0]) || {} }),
  };
  const ctx = { $, $input, console };
  const res = vm.runInNewContext('(function(){\n' + src + '\n})()', ctx);
  return res[0].json;
}

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: candWf } = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

  // T1: Exact diff, hashes, connection check, byte-exact revert roundtrip
  console.log('--- T1: Exact 6 modified + 1 added node (499 -> 500), wiring, hashes, revert roundtrip ---');
  assert.strictEqual(baseWf.nodes.length, 499);
  assert.strictEqual(candWf.nodes.length, 500);
  const baseByName = Object.fromEntries(baseWf.nodes.map(n => [n.name, n]));
  const candByName = Object.fromEntries(candWf.nodes.map(n => [n.name, n]));
  const modified = [];
  for (const n of baseWf.nodes) {
    if (JSON.stringify(n) !== JSON.stringify(candByName[n.name])) modified.push(n.name);
  }
  assert.deepStrictEqual(modified.sort(), manifest.nodes_modified.slice().sort());
  assert.strictEqual(modified.length, 6);
  const added = candWf.nodes.filter(n => !baseByName[n.name]).map(n => n.name);
  assert.deepStrictEqual(added, ['Get Early Alternate Save']);

  // Verify Panel Done -> Shadow Gate? & Panel Tokens preserved, Derive Outcome -> Get Early Alternate Save -> Panel Done
  assert.deepStrictEqual(candWf.connections['Derive Outcome'].main[0], [{ node: 'Get Early Alternate Save', type: 'main', index: 0 }]);
  assert.deepStrictEqual(candWf.connections['Derive Outcome'].main[1], baseWf.connections['Derive Outcome'].main[1]);
  assert.deepStrictEqual(candWf.connections['Get Early Alternate Save'].main[0], [{ node: 'Panel Done', type: 'main', index: 0 }]);
  assert.deepStrictEqual(candWf.connections['Panel Done'], baseWf.connections['Panel Done']);

  // Verify node hashes
  for (const name of modified) {
    assert.strictEqual(manifest.node_hashes[name].base_sha256, sha256(baseByName[name].parameters.jsCode));
    assert.strictEqual(manifest.node_hashes[name].cand_sha256, sha256(candByName[name].parameters.jsCode));
  }

  // Byte-exact revert roundtrip
  const rev = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  const clone = JSON.parse(JSON.stringify(candWf));
  for (const op of rev.operations) {
    if (op.type === 'updateNode') {
      clone.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
    } else if (op.type === 'removeNode') {
      clone.nodes = clone.nodes.filter(x => x.id !== op.nodeId);
      delete clone.connections[op.nodeName];
    } else if (op.type === 'removeConnection') {
      const br = clone.connections[op.source] && clone.connections[op.source][op.sourceOutput];
      if (br && br[op.sourceIndex]) {
        br[op.sourceIndex] = br[op.sourceIndex].filter(e => e.node !== op.target);
      }
    } else if (op.type === 'addConnection') {
      clone.connections[op.source][op.sourceOutput][op.sourceIndex].push({ node: op.target, type: op.targetInput, index: op.targetIndex });
    }
  }
  assert.strictEqual(JSON.stringify(clone), JSON.stringify(baseWf), 'Revert roundtrip failed');
  console.log('PASS T1: 6 modified + 1 added node (499 -> 500), wiring & hashes verified, revert roundtrip byte-exact');

  // T2: Known-bad 1 (Cure & FUM forward-carry under Rev 32 PFN failure)
  console.log('--- T2: Known-bad 1 (Cure & FUM forward-carry via __cc_carried; skip=0; dedupe=1) ---');
  function evalCureNormalize(libLineIdx, itJson, src) {
    const line = candLib.lines[libLineIdx];
    const retLine = candLib.lines[2001];
    const ctx = {
      it: { json: itJson },
      src,
      cureText: (j) => ({ ok: true, text: 'RESPONSE: K-W 1 | CURED' }),
      fumJoin2024: (f, r2) => ({ ok: true, text: (f && f.text || '') + '\n' + (r2 && r2.text || '') }),
      fumAsk2024: () => null,
      enfPrompt: () => null,
    };
    return vm.runInNewContext('(function(){\n' + line + '\n' + retLine.replace(/\s*\}\);\s*$/, '\n') + '})()', ctx).json;
  }
  const pc1 = evalCureNormalize(2000, { id: 'gen-pc1', model: 'qwen/qwen-4-max', usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.01 } }, { who: 'panel', idx: 0, jidx: 5 });
  const pc2 = evalCureNormalize(2000, { id: 'gen-pc2', model: 'google/gemini-4-hydrogen', usage: { prompt_tokens: 1100, completion_tokens: 210, cost: 0.011 } }, { who: 'panel', idx: 1, jidx: 5 });
  const pc3 = evalCureNormalize(2000, { id: 'gen-pc3', model: 'google/gemini-4-argon', usage: { prompt_tokens: 1200, completion_tokens: 220, cost: 0.012 } }, { who: 'panel', idx: 2, jidx: 5 });
  const pcSkip = evalCureNormalize(2000, { cure: { who: 'panel', idx: 2, skip: 'no violation in this seat' } }, { who: 'panel', idx: 2, skip: 'no violation in this seat' });
  const ac1 = evalCureNormalize(2002, { id: 'gen-ac1', model: 'google/gemini-4-neon', usage: { prompt_tokens: 1300, completion_tokens: 230, cost: 0.013 } }, { who: 'alternate', k: 0 });
  const ac2First = evalCureNormalize(2002, { id: 'gen-ac2', model: 'anthropic/claude-opus-4', usage: { prompt_tokens: 1400, completion_tokens: 240, cost: 0.014 } }, { who: 'alternate', k: 1 });
  // Simulate FUM follow-up on ac2
  const ac2Fum = evalCureNormalize(2002, {
    fum_done: true,
    fum_first: ac2First.reply,
    fum_call: { id: 'gen-ac2-fum', model: 'anthropic/claude-opus-4', usage: { prompt_tokens: 1500, completion_tokens: 100, cost: 0.008 } },
    fum_items: [],
    fum_others: [],
  }, { who: 'alternate', k: 1 });

  assert.strictEqual(pc1.cc_calls.length, 1);
  assert.strictEqual(pc1.cc_calls[0].n, 'Panel Cure Call 1 openrouter');
  assert.strictEqual(pcSkip.cc_calls.length, 0, 'cure.skip === true must emit 0 entries');
  assert.strictEqual(ac2Fum.cc_calls.length, 2, 'FUM follow-up must preserve first cure call + append FUM call');
  assert.strictEqual(ac2Fum.cc_calls[0].id, 'gen-ac2');
  assert.strictEqual(ac2Fum.cc_calls[1].n, 'FUM Call Alternate openrouter');

  const carriedAll = [].concat(pc1.cc_calls, pc2.cc_calls, pc3.cc_calls, pcSkip.cc_calls, ac1.cc_calls, ac2Fum.cc_calls);
  assert.strictEqual(carriedAll.length, 6);

  // Run Panel Tokens with Rev 32 PFN throws on Panel Cure Call 1..3 & Alternate Cure Call
  const ptT2 = runPanelTokens(candWf, {
    nodes: {
      'Init Seats': { items: [{ run_token: 'T2-TOK', dry: false, regrade: false }] },
      'Build Save Body': { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] },
      'Panel Cure Call 1 openrouter': { throws: true },
      'Panel Cure Call 2 openrouter': { throws: true },
      'Panel Cure Call 3 openrouter': { throws: true },
      'Alternate Cure Call openrouter': { throws: true },
      'FUM Call Alternate openrouter': { throws: true },
    },
    inputItems: [{ __cc_carried: carriedAll, __a379_passes: [], __ea_save: [] }],
  });
  assert.strictEqual(ptT2.calls.length, 6, 'Panel Tokens must capture all 3 Panel Cure + 2 Alt Cure + 1 FUM calls via __cc_carried');
  assert(ptT2.calls.every(e => e.i > 0 && e.o > 0), 'All carried Cure/FUM calls must have non-zero tokens');

  // Also test dedupe when direct lookup SUCCEEDS alongside __cc_carried (must still be 6, not 7!)
  const ptT2Dedupe = runPanelTokens(candWf, {
    nodes: {
      'Init Seats': { items: [{ run_token: 'T2-TOK', dry: false, regrade: false }] },
      'Build Save Body': { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] },
      'Panel Cure Call 1 openrouter': { items: [{ id: 'gen-pc1', model: 'qwen/qwen-4-max', usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.01 } }] },
    },
    inputItems: [{ __cc_carried: carriedAll, __a379_passes: [], __ea_save: [] }],
  });
  assert.strictEqual(ptT2Dedupe.calls.length, 6, 'Direct lookup + __cc_carried must dedupe by id (6, not 7)');
  console.log('PASS T2: Cure & FUM forward-carry captures all 6 calls under PFN failure, skips cure.skip (0), and dedupes cleanly');

  // T3: Known-bad 2 (Multi-pass R2 Child opus + sonnet)
  console.log('--- T3: Known-bad 2 (Multi-pass R2 Child opus + sonnet via Pass Accumulate -> Alternate Merge -> Panel Tokens) ---');
  const paCode = candByName['Pass Accumulate'].parameters.jsCode;
  const paTail = paCode.split('\n').slice(-2).join('\n');
  function runPaTail(__ST, __in) {
    const ctx = { __AMOUT: [{ json: { bodies: [], __cc_carried: [] } }], __ST, __in, __a2r: { run: true }, __err: null };
    return vm.runInNewContext('(function(){\n' + paTail + '\n})()', ctx)[0].json;
  }
  const pass2Out = runPaTail({ pass: 2, passes: [] }, {
    __a379_nodes: {
      'R2 Alternate Call openrouter': { ran: true, items: [{ id: 'gen-r2-opus', model: 'anthropic/claude-opus-4', usage: { prompt_tokens: 50000, completion_tokens: 4000, cost: 0.85 } }] },
    },
  });
  const pass3Out = runPaTail({ pass: 3, passes: pass2Out.__a379.passes }, {
    __a379_nodes: {
      'R2 Alternate Call openrouter': { ran: true, items: [{ id: 'gen-r2-sonnet', model: 'anthropic/claude-sonnet-4', usage: { prompt_tokens: 45000, completion_tokens: 3500, cost: 0.42 } }] },
    },
  });
  assert.strictEqual(pass3Out.__a379.passes.length, 2);
  assert(pass3Out.__a379.passes[0].nodes['R2 Alternate Call openrouter'].ran === true, 'Pass 2 opus nodes preserved in passes[0]');
  assert(pass3Out.__a379.passes[1].nodes['R2 Alternate Call openrouter'].ran === true, 'Pass 3 sonnet nodes preserved in passes[1]');

  // Alternate Merge line 2 preserves __a379_passes
  const amLine2 = candByName['Alternate Merge'].parameters.jsCode.split('\n')[1];
  const amCtx = {
    $: (n) => n === 'Pass Accumulate' ? { isExecuted: true, first: () => ({ json: pass3Out }) } : { isExecuted: false },
  };
  const xOut = vm.runInNewContext('(function(){\n' + amLine2 + '\nreturn x;})();\nreturn R1;\n})()', amCtx);
  assert.strictEqual(xOut.__a379_passes.length, 2, 'Alternate Merge must forward __a379_passes');

  // Panel Tokens with Pass Accumulate throwing (Rev 32 PFN failure) still captures BOTH opus + sonnet via __a379_passes
  const ptT3 = runPanelTokens(candWf, {
    nodes: {
      'Init Seats': { items: [{ run_token: 'T3-TOK', dry: false, regrade: false }] },
      'Build Save Body': { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] },
      'Pass Accumulate': { throws: true },
    },
    inputItems: [{ __cc_carried: [], __a379_passes: xOut.__a379_passes, __ea_save: [] }],
  });
  const r2Calls = ptT3.calls.filter(c => c.n === 'R2 Alternate Call openrouter');
  assert.strictEqual(r2Calls.length, 2, 'Panel Tokens must capture BOTH pass 2 (opus) and pass 3 (sonnet) R2 calls');
  assert.deepStrictEqual(Array.from(r2Calls.map(c => c.m)), ['anthropic/claude-opus-4', 'anthropic/claude-sonnet-4']);
  console.log('PASS T3: Multi-pass R2 Child (opus + sonnet) captured from __a379_passes even when Pass Accumulate lookup fails');

  // T4: Known-bad 3 (Run 44708 ea_id35 unbilled + matched dedupe)
  console.log('--- T4: Known-bad 3 (Run 44708 ea_id35 195462/77996 unbilled + matched responseId dedupe) ---');
  const ea44708 = JSON.parse(fs.readFileSync(EA_44708, 'utf8')).ea[0];
  assert.strictEqual(ea44708.id, 35);
  assert.strictEqual(ea44708.reply.id, undefined);
  assert(typeof ea44708.reply.responseId === 'string' && ea44708.reply.responseId.length > 0);

  // (a) Unmatched: Early Alternate Reply did NOT run, Get Early Alternate Save returns ea_id35
  const ptT4a = runPanelTokens(candWf, {
    nodes: {
      'Init Seats': { items: [{ run_token: 'ODV1-44708-0v78mnlv', dry: false, regrade: false }] },
      'Build Save Body': { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] },
      'Get Early Alternate Save': { items: [ea44708] },
    },
    inputItems: [{ __cc_carried: [], __a379_passes: [], __ea_save: [ea44708] }],
  });
  assert.strictEqual(ptT4a.calls.length, 1, 'ea_id35 must be billed strictly once (even when present in both Get Early Alternate Save and __ea_save)');
  assert.strictEqual(ptT4a.calls[0].f, 'gemini');
  assert.strictEqual(ptT4a.calls[0].i, 195462);
  assert.strictEqual(ptT4a.calls[0].o, 77996);
  assert.strictEqual(ptT4a.calls[0].cr, 0);

  // (b) Matched: Early Alternate Reply DID run with the same responseId alongside Get Early Alternate + Get Early Alternate Save
  const ptT4b = runPanelTokens(candWf, {
    nodes: {
      'Init Seats': { items: [{ run_token: 'ODV1-44708-0v78mnlv', dry: false, regrade: false }] },
      'Build Save Body': { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] },
      'Early Alternate Reply': { items: [ea44708.reply] },
      'Get Early Alternate': { items: [ea44708] },
      'Get Early Alternate Save': { items: [ea44708] },
    },
    inputItems: [{ __cc_carried: [], __a379_passes: [], __ea_save: [ea44708] }],
  });
  assert.strictEqual(ptT4b.calls.length, 1, 'Matched Early Alternate Reply + Get Early Alternate + Get Early Alternate Save must dedupe to 1 entry');

  // (c) WALL-13989 Item 5: exact live get_early_alternate() JSONB shape (NO row.id, NO reply.id, NO reply.responseId)
  // Both with payload_sha AND without payload_sha (fallback seat_for|alt_seat|api_model|ms) must dedupe across
  // Get Early Alternate + Get Early Alternate Save + __ea_save and bill strictly once each!
  const eaLiveShapeSha = {
    seat_for: 'gemini',
    alt_seat: 'neon',
    api_model: 'google/gemini-4-neon',
    payload_sha: 'sha256_deadbeef_wall13989',
    reply: { modelVersion: 'gemini-4-neon', usageMetadata: { promptTokenCount: 195462, candidatesTokenCount: 11872, thoughtsTokenCount: 66124, cachedContentTokenCount: 0 } },
    error: null,
    ms: 42000,
  };
  const eaLiveShapeNoSha = {
    seat_for: 'qwen4max',
    alt_seat: 'argon',
    api_model: 'google/gemini-4-argon',
    payload_sha: null,
    reply: { modelVersion: 'gemini-4-argon', usageMetadata: { promptTokenCount: 100000, candidatesTokenCount: 5000, thoughtsTokenCount: 10000, cachedContentTokenCount: 0 } },
    error: null,
    ms: 31000,
  };
  const ptT4c = runPanelTokens(candWf, {
    nodes: {
      'Init Seats': { items: [{ run_token: 'ODV1-44708-0v78mnlv', dry: false, regrade: false }] },
      'Build Save Body': { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] },
      'Get Early Alternate': { items: [eaLiveShapeSha, eaLiveShapeNoSha] },
      'Get Early Alternate Save': { items: [eaLiveShapeSha, eaLiveShapeNoSha] },
    },
    inputItems: [{ __cc_carried: [], __a379_passes: [], __ea_save: [eaLiveShapeSha, eaLiveShapeNoSha] }],
  });
  assert.strictEqual(ptT4c.calls.length, 2, 'Live get_early_alternate() shape (no row.id, no reply.id/responseId) must dedupe to strictly 1 per row (2 total, not 6)');
  assert.strictEqual(ptT4c.calls[0].i, 195462);
  assert.strictEqual(ptT4c.calls[1].i, 100000);
  console.log('PASS T4: Run 44708 ea_id35 billed once (f=gemini, i=195462, o=77996, cr=0); matched responseId & WALL-13989 live get_early_alternate() no-id/no-responseId shapes deduped cleanly');

  // T5: Known-good (Rev 32 49 baseline calls parity)
  console.log('--- T5: Known-good (Run 44708 49 baseline call_costs parity) ---');
  const dr44708 = JSON.parse(fs.readFileSync(DR_44708, 'utf8'));
  const baseCalls = dr44708.call_costs;
  assert.strictEqual(baseCalls.length, 49);
  const byNode = {};
  baseCalls.forEach((c, idx) => {
    if (!byNode[c.n]) byNode[c.n] = { items: [] };
    if (c.f === 'gemini') {
      byNode[c.n].items.push({ responseId: 'b49-' + idx, modelVersion: c.m, usageMetadata: { promptTokenCount: c.i + (c.cr || 0), candidatesTokenCount: c.o, thoughtsTokenCount: 0, cachedContentTokenCount: c.cr || 0 } });
    } else if (c.f === 'anthropic') {
      byNode[c.n].items.push({ id: 'b49-' + idx, model: c.m, usage: { input_tokens: c.i, output_tokens: c.o, cache_read_input_tokens: c.cr || 0, cache_creation_input_tokens: (c.w1 || 0) + (c.w5 || 0), cache_creation: { ephemeral_1h_input_tokens: c.w1 || 0 } } });
    } else if (c.f === 'openrouter') {
      byNode[c.n].items.push({ id: 'b49-' + idx, model: c.m, usage: { prompt_tokens: c.i + (c.cr || 0) + (c.ov ? 0 : (c.w5 || 0)), completion_tokens: c.o, cost: c.b, prompt_tokens_details: { cached_tokens: c.cr || 0, cache_write_tokens: c.w5 || 0 } } });
    } else {
      byNode[c.n].items.push({ id: 'b49-' + idx, model: c.m, usage: { prompt_tokens: c.i + (c.cr || 0), completion_tokens: c.o, total_tokens: c.i + (c.cr || 0) + c.o, prompt_tokens_details: { cached_tokens: c.cr || 0 } } });
    }
  });
  byNode['Init Seats'] = { items: [{ run_token: 'ODV1-44708-0v78mnlv', dry: false, regrade: false }] };
  byNode['Build Save Body'] = { items: [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }] };
  const baseOut = runPanelTokens(baseWf, { nodes: byNode, inputItems: [{}] });
  const candOut = runPanelTokens(candWf, { nodes: byNode, inputItems: [{}] });
  assert.strictEqual(baseOut.calls.length, 49);
  assert.strictEqual(candOut.calls.length, 49);
  assert.strictEqual(candOut.p_input, baseOut.p_input);
  assert.strictEqual(candOut.p_output, baseOut.p_output);
  assert.strictEqual(candOut.p_cache_read, baseOut.p_cache_read);
  assert.strictEqual(candOut.p_cache_write, baseOut.p_cache_write);
  console.log('PASS T5: All 49 Run 44708 baseline calls have exact token sum parity (base === rev37)');

  // T6: Formal hygiene
  console.log('--- T6: Formal hygiene check ---');
  const patchObj = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  for (const op of patchObj.ops) {
    if (op.replace != null) {
      assert(!op.replace.includes('\u2014'), 'Em dash in ' + op.id);
      assert(!op.replace.includes('\r'), 'CR in ' + op.id);
      assert(!/\\u[0-9a-fA-F]{4}/.test(op.replace), 'BB-4530 \\uXXXX in ' + op.id);
      assert(!/\b(reasoning_effort|thinking_budget|include_reasoning)\b/i.test(op.replace), '04.0 reasoning field in ' + op.id);
    }
  }
  console.log('PASS T6: Zero em dashes, zero CR, zero \\uXXXX, zero 04.0 reasoning fields');
  console.log('\nALL REV 37 VERIFICATION TESTS PASSED (6/6).');
}

main();
