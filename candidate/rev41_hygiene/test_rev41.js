#!/usr/bin/env node
'use strict';
/**
 * Exhaustive offline VM replay & regression test suite for candidate/rev41_hygiene/wf_main_rev41_candidate.json.
 * Tests all 5 packages (BUG-45081-1 Option 1B, BUG-45081-2, BUG-45081-3, BUG-45081-5, WALL-14161 3a-3d+4e)
 * against inputs/run_45081/, inputs/run_45020/, inputs/run_44939/, inputs/runs_5_*, and synthetic controls.
 * Strictly offline: zero network, zero n8n, zero DB writes.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev40_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev41_candidate.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');

const baseWf = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8')).wf;
const candWf = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8')).wf;
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

const nodeByName = (wf, name) => wf.nodes.find(n => n.name === name);
const baseParts = C.splitLib(nodeByName(baseWf, 'Shared Library').parameters.jsCode);
const candParts = C.splitLib(nodeByName(candWf, 'Shared Library').parameters.jsCode);

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('PASS:', name);
}

// Extract __ZH and call helper from a Build node by compiling code up to __ZH declaration
function extractZH(nodeCode) {
  const idx = nodeCode.indexOf('const __ZH=');
  assert(idx >= 0, 'const __ZH= missing');
  const end = nodeCode.indexOf('\nreturn [{json:', idx);
  assert(end > idx, 'return line missing after __ZH');
  // Find __L definition line to keep node lookup mockable
  const lIdx = nodeCode.indexOf('const __L={');
  assert(lIdx >= 0 && lIdx < idx, 'const __L missing');
  const lEnd = nodeCode.indexOf('};', lIdx) + 2;
  const src = nodeCode.slice(lIdx, lEnd) + '\n' + nodeCode.slice(idx, end) + '\nreturn { __ZH, __L };';
  return src;
}

function runNode(code, env) {
  const ctx = {
    $input: { first: () => ({ json: env.inputFirst || {} }), all: () => (env.inputAll || []).map(j => ({ json: j })) },
    $execution: { customData: { set: () => {}, get: () => null } },
    $: (name) => {
      const val = env.nodes && Object.prototype.hasOwnProperty.call(env.nodes, name) ? env.nodes[name] : null;
      return {
        isExecuted: name === 'Shared Library' ? true : (val !== null && val !== undefined),
        params: name === 'Shared Library' ? { jsCode: env.slCode || candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode } : {},
        first: () => ({ json: Array.isArray(val) ? val[0] : val }),
        all: () => (Array.isArray(val) ? val : val ? [val] : []).map(j => ({ json: j })),
      };
    },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error, parseInt, parseFloat, isNaN, isFinite,
  };
  vm.createContext(ctx);
  const __res = vm.runInContext('(function(){\n' + code + '\n})()', ctx);
  return __res === undefined ? undefined : JSON.parse(JSON.stringify(__res));
}

function extractReasoningText(vraw) {
  const s = String(vraw || '');
  try {
    const j = JSON.parse(s.replace(/\[AUDIT[\s\S]*$/, '').replace(/^(?:SUPERSEDED[^\n]*\n)+/, '').trim());
    if (j && typeof j.reasoning === 'string') return j.reasoning;
  } catch (e) {}
  const m = s.match(/"reasoning"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (m) { try { return JSON.parse('"' + m[1] + '"'); } catch (e) {} }
  return s;
}

// =========================================================================
// 1. Structural & Manifest Checks
// =========================================================================
check('1_structural_and_revert_files', () => {
  assert.strictEqual(candWf.nodes.length, 504);
  assert.strictEqual(candParts.lines.length, 3953);
  assert.strictEqual(manifest.candidate.unpack_checks.V1_roundtrip_bytes_identical, true);
  assert.strictEqual(manifest.candidate.unpack_checks.V1b_idx_matches_exact_offsets, true);
  assert.strictEqual(manifest.candidate.unpack_checks.V2_header_sha_matches, true);
  assert.strictEqual(manifest.candidate.unpack_checks.V3_all_map_entries_rebuild_to_n, true);
  assert.strictEqual(manifest.candidate.unpack_checks.V4a_all_map_sources_compile, true);
  assert.strictEqual(manifest.candidate.unpack_checks.V4b_all_code_nodes_compile, true);
  assert.strictEqual(manifest.candidate.unpack_checks.V5_all_stubs_rebuild, true);
  assert.strictEqual(manifest.candidate.verify_rest_of_json_identical, true);
  assert.strictEqual(manifest.candidate.verify_no_new_computed_dollar, true);
  for (const pkgId of ['bug45081_1', 'bug45081_2', 'bug45081_3', 'bug45081_5', 'wall14161']) {
    const rf = path.join(__dirname, `revert_pkg_${pkgId}.json`);
    assert(fs.existsSync(rf), `Missing revert file ${rf}`);
  }
  const revAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_rev41_all.json'), 'utf8'));
  const baseByName = Object.fromEntries(baseWf.nodes.map(n => [n.name, n]));
  for (const entry of revAll.main.nodes) {
    assert.strictEqual(entry.base_jsCode, baseByName[entry.node].parameters.jsCode, `revert mismatch on ${entry.node}`);
  }
});

// =========================================================================
// 2. BUG-45081-1 (Option 1B Grok monotonic append in __ZH)
// =========================================================================
check('2_bug45081_1_zh_grok_and_non_grok', () => {
  const sysPrompt = 'SYSTEM';
  const d2Msgs = [{ role: 'user', content: 'D1_u' }, { role: 'assistant', content: 'D1_a' }, { role: 'user', content: 'D2_u' }];
  const d2Draft = 'D2_a_draft';
  const d2bNote = 'BARRED_NOTE_D2B';
  const d2bMsgs = d2Msgs.concat([{ role: 'assistant', content: d2Draft }, { role: 'user', content: d2bNote }]);
  const d2bRaw = 'D2B_a_final';
  const d3Turn = [{ role: 'user', content: 'D3_u' }];

  const d3BaseSrc = extractZH(nodeByName(baseWf, 'D3 Build').parameters.jsCode);
  const d3CandSrc = extractZH(nodeByName(candWf, 'D3 Build').parameters.jsCode);

  const mockNodes = {
    'D2 Build': { call: { body: { model: 'grok-4.7', messages: [{ role: 'system', content: sysPrompt }, ...d2Msgs] } } },
    'D2B Build': { resend: true, call: { fam: 'grok', body: { model: 'grok-4.7', messages: [{ role: 'system', content: sysPrompt }, ...d2bMsgs] } } },
    'D2B Extract': { raw: d2bRaw },
  };
  const runZH = (src, seat, ms, nodesOverride) => {
    const ctx = {
      $: (nm) => ({
        isExecuted: nodesOverride[nm] != null,
        first: () => ({ json: nodesOverride[nm] }),
      }),
    };
    vm.createContext(ctx);
    const mod = vm.runInContext('(function(){\n' + src + '\n})()', ctx);
    return JSON.parse(JSON.stringify(mod.__ZH('D', '2', seat, ms)));
  };

  // Base drops D2_a_draft & D2B_note (causes xAI KV cache reset to 1152 tokens on D3!)
  const baseOutGrok = runZH(d3BaseSrc, { fam: 'grok', model: 'x-ai/grok-4.7' }, d3Turn, mockNodes);
  assert.deepStrictEqual(baseOutGrok.map(m => m.content), ['D1_u', 'D1_a', 'D2_u', 'D2B_a_final', 'D3_u']);

  // Candidate keeps D2_a_draft & BARRED_NOTE_D2B on Grok Direct OR OpenRouter x-ai/grok-4.7
  const candOutGrok = runZH(d3CandSrc, { fam: 'grok', model: 'x-ai/grok-4.7' }, d3Turn, mockNodes);
  assert.deepStrictEqual(candOutGrok.map(m => m.content), ['D1_u', 'D1_a', 'D2_u', 'D2_a_draft', 'BARRED_NOTE_D2B', 'D2B_a_final', 'D3_u']);
  const candOutOrGrok = runZH(d3CandSrc, { fam: 'openrouter', model: 'x-ai/grok-4.7' }, d3Turn, mockNodes);
  assert.deepStrictEqual(candOutOrGrok, candOutGrok);

  // Fallback when D2B skipped (resend: false, no call)
  const mockNoResend = { ...mockNodes, 'D2B Build': { resend: false, why: 'no barred move' } };
  const candOutSkip = runZH(d3CandSrc, { fam: 'grok', model: 'x-ai/grok-4.7' }, d3Turn, mockNoResend);
  assert.deepStrictEqual(candOutSkip, baseOutGrok);

  // Non-Grok providers remain 100% identical to base
  for (const s of [
    { fam: 'openai', model: 'gpt-6.2-sol' },
    { fam: 'anthropic', model: 'anthropic/claude-opus-4' },
    { fam: 'gemini', model: 'gemini-4-hydrogen' },
    { fam: 'openrouter', model: 'qwen/qwen4-max' },
  ]) {
    const bOut = runZH(d3BaseSrc, s, d3Turn, mockNodes);
    const cOut = runZH(d3CandSrc, s, d3Turn, mockNodes);
    assert.deepStrictEqual(cOut, bOut, `Non-grok ${s.fam} changed!`);
  }

  // Verify C3, D4, C4 also compile and chain monotonically for Grok
  for (const [nd, side, prev] of [['D4 Build', 'D', '3'], ['C3 Build', 'C', '2'], ['C4 Build', 'C', '3']]) {
    const src = extractZH(nodeByName(candWf, nd).parameters.jsCode);
    const bName = side + prev + ' Build', bbName = side + prev + 'B Build', exName = side + prev + 'B Extract';
    const ctx = {
      $: (nm) => ({
        isExecuted: [bName, bbName, exName].includes(nm),
        first: () => ({
          json: nm === bbName ? { resend: true, call: { body: { messages: [{ role: 'user', content: 'U1' }, { role: 'assistant', content: 'DRAFT' }, { role: 'user', content: 'NOTE' }] } } }
              : nm === bName ? { call: { body: { messages: [{ role: 'user', content: 'U1' }] } } }
              : { raw: 'FINAL_B' }
        }),
      }),
    };
    vm.createContext(ctx);
    const mod = vm.runInContext('(function(){\n' + src + '\n})()', ctx);
    const out = mod.__ZH(side, prev, { fam: 'grok', model: 'grok-4.7' }, [{ role: 'user', content: 'NEXT' }]);
    assert.deepStrictEqual(out.map(m => m.content), ['U1', 'DRAFT', 'NOTE', 'FINAL_B', 'NEXT'], `Failed on ${nd}`);
  }
});

// =========================================================================
// 3. BUG-45081-2 (Assume Check Build CR2 91..96 filter)
// =========================================================================
check('3_bug45081_2_assume_check_empirical_and_fallback', () => {
  const acbBase = nodeByName(baseWf, 'Assume Check Build').parameters.jsCode;
  const acbCand = nodeByName(candWf, 'Assume Check Build').parameters.jsCode;

  const evalACB = (code, row) => {
    const seats = { run_token: row.run_token || 'test', enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol' } };
    const out = runNode(code, {
      nodes: {
        'Init Seats': seats,
        'Resolve Seats': seats,
        'Final Output': row,
        'Enforcer Record': { enforcer_rows: [] },
        'Panel Cure Check': { bodies: [] },
      },
    });
    return out[0].json;
  };

  // Run 45081
  const r81 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45081/debate_results_row.json'), 'utf8'));
  const r81Map = { run_token: '45081', cr1: r81.claude_r1, gr1: r81.engine_r1, cr2: r81.claude_r2, gr2: r81.engine_r2, cr3: r81.engine_r3, dr3: r81.challenger_r3 };
  const b81 = evalACB(acbBase, r81Map), c81 = evalACB(acbCand, r81Map);
  assert.strictEqual(b81.acx_skip, false);
  assert.strictEqual(c81.acx_skip, false);
  assert.strictEqual(b81.prem.length, 18);
  assert.strictEqual(c81.prem.length, 12);
  assert(c81.prem.every(p => p.n <= 6 && !p.r2));
  assert.strictEqual(c81.presses.length, b81.presses.length);
  const bCh = JSON.stringify(b81.body).length, cCh = JSON.stringify(c81.body).length;
  console.log(`  [45081] premises: ${b81.prem.length} -> ${c81.prem.length}, presses: ${c81.presses.length}, body chars saved: ${bCh - cCh}`);

  // Run 45020
  const er1 = fs.readFileSync(path.join(ROOT, 'inputs/run_45020/engine_r1.txt'), 'utf8');
  const er2 = fs.readFileSync(path.join(ROOT, 'inputs/run_45020/engine_r2.txt'), 'utf8');
  const er3 = fs.readFileSync(path.join(ROOT, 'inputs/run_45020/engine_r3.txt'), 'utf8');
  const cr1 = fs.readFileSync(path.join(ROOT, 'inputs/run_45020/claude_r1.txt'), 'utf8');
  const cr2 = fs.readFileSync(path.join(ROOT, 'inputs/run_45020/claude_r2.txt'), 'utf8');
  const dr3_20 = fs.readFileSync(path.join(ROOT, 'inputs/run_45020/challenger_r3.txt'), 'utf8');
  const r20Map = { run_token: '45020', cr1: cr1, gr1: er1, cr2: cr2, gr2: er2, cr3: er3, dr3: dr3_20 };
  const b20 = evalACB(acbBase, r20Map), c20 = evalACB(acbCand, r20Map);
  assert.strictEqual(b20.prem.length, 18);
  assert.strictEqual(c20.prem.length, 12);
  console.log(`  [45020] premises: ${b20.prem.length} -> ${c20.prem.length}, presses: ${c20.presses.length}, body chars saved: ${JSON.stringify(b20.body).length - JSON.stringify(c20.body).length}`);

  // Run 44939
  const c39_1 = fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r1.txt'), 'utf8');
  const c39_2 = fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r2.txt'), 'utf8');
  const c39_3 = fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r3.txt'), 'utf8');
  const d39_1 = fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r1.txt'), 'utf8');
  const d39_2 = fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r2.txt'), 'utf8');
  const d39_3 = fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r3.txt'), 'utf8');
  const r39Map = { run_token: '44939', cr1: d39_1, gr1: c39_1, cr2: d39_2, gr2: c39_2, cr3: d39_3, dr3: c39_3 };
  const b39 = evalACB(acbBase, r39Map), c39 = evalACB(acbCand, r39Map);
  assert.strictEqual(b39.prem.length, 9);
  assert.strictEqual(c39.prem.length, 8);
  console.log(`  [44939] premises: ${b39.prem.length} -> ${c39.prem.length}, presses: ${c39.presses.length}, body chars saved: ${JSON.stringify(b39.body).length - JSON.stringify(c39.body).length}`);

  // Synthetic fallback: empty CR3 retains ASK 525 91..96!
  const fbMap = { run_token: 'fallback', cr1: r81.claude_r1, gr1: r81.engine_r1, cr2: r81.claude_r2, gr2: r81.engine_r2, cr3: '', dr3: r81.challenger_r3 };
  const cFb = evalACB(acbCand, fbMap);
  assert.strictEqual(cFb.prem.filter(p => p.r2 && p.n >= 91).length, 6, 'ASK 525 fallback broken!');
});

// =========================================================================
// 4. BUG-45081-3 (cureRewrite stale BROKEN summary cleanup & Format Markdown)
// =========================================================================
check('4_bug45081_3_cure_rewrite_1326_1328_1327', () => {
  // Build cureRewrite, cureSupHead & kcmtGrade2024 in VM from Panel Cure Check library slice
  const pccCandSrc = C.rebuild(candParts.lines, candParts.map['Panel Cure Check']);
  const pccMod = (() => {
    const cutAt = pccCandSrc.indexOf("const PP=$('Panel Payloads')");
    const fn = new Function(pccCandSrc.slice(0, cutAt) + '\nreturn { cureRewrite, cureSupHead, kcmtGrade2024 };');
    return fn();
  })();

  const fmCode = nodeByName(candWf, 'Format Markdown').parameters.jsCode;
  const fmHeadIdx = fmCode.indexOf('const demote = ');
  const fmPanelIdx = fmCode.indexOf('const g4Line=');
  const fmPre = fmCode.slice(0, fmCode.indexOf('const VSIDE =')) + '\nconst VSIDE=" (test)";const cnt=n=>String(n);\n' + fmCode.slice(fmHeadIdx, fmCode.indexOf('const DIAG_MARK')) + '\n' + fmCode.slice(fmCode.indexOf('const curedTo ='), fmPanelIdx) + '\nreturn { panelText, curedTo, beforeCure, superApply, superOf };';
  const slCode = nodeByName(candWf, 'Shared Library').parameters.jsCode;
  const fmCtx = {
    $: (name) => name === 'Shared Library'
      ? { params: { jsCode: slCode }, isExecuted: true, first: () => ({ json: {} }), all: () => [] }
      : name === 'Get Row'
        ? { isExecuted: true, first: () => ({ json: { id: 45081, defender_engine: 'grok', defender_model: 'grok-4.7', challenger_engine: 'spark', challenger_model: 'muse-spark-1.3' } }), all: () => [] }
        : { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error, parseInt, parseFloat, isNaN, isFinite,
  };
  vm.createContext(fmCtx);
  const fmMod = vm.runInContext('(function(){\n' + fmPre + '\n})()', fmCtx);

  const j81 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45081/debate_judgments.json'), 'utf8'));
  for (const id of [1326, 1328]) {
    const j = j81.find(x => x.id === id);
    const a = j.verdict_raw.indexOf('{'), b = j.verdict_raw.lastIndexOf('}');
    const obj = JSON.parse(j.verdict_raw.slice(a, b + 1));
    // Reconstruct pre-flip state: strip SUPERSEDED BY header and set verdict_tag back to BROKEN
    obj.verdict_tag = 'BROKEN';
    obj.reasoning = obj.reasoning.replace(/^SUPERSEDED BY SEND-BACK:[^\n]*\n/, '');
    const preRaw = JSON.stringify(obj, null, 2);
    const F0 = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
    const R = {
      fields: { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 },
      tag: 'HELD-1',
      retracted: ['none'],
      audit: '[AUDIT v37: SEND-BACK APPLIED -- TEST]',
      rp: [],
    };
    let out = pccMod.cureRewrite(preRaw, true, R, j.judge_seat, F0);
    out = pccMod.cureSupHead(out, 'BROKEN', 'HELD', 'SEND-BACK');

    const oa = out.indexOf('{'), ob = out.lastIndexOf('}');
    const outObj = JSON.parse(out.slice(oa, ob + 1));
    assert(outObj.reasoning.includes('VERDICT SUMMARY: HELD (superseded original broken summary after send-back; see RESULT and KEYSTONE)'), `Missing VERDICT SUMMARY in J[${id}]`);
    assert(!/^[ \t*_]*BROKEN\b/m.test(outObj.reasoning), `Stale BROKEN opening line left in J[${id}]`);
    assert(out.includes('LABEL: VERDICT SUMMARY; ORIGINAL: BROKEN --'), `Missing AUDIT v27 VERDICT SUMMARY preservation in J[${id}]`);

    // Check Format Markdown renders corrected summary + superseded blockquote cleanly
    const md = fmMod.panelText(out, { ...j, verdict_tag: 'HELD' });
    assert(md.includes('VERDICT SUMMARY: HELD (superseded original broken summary after send-back; see RESULT and KEYSTONE) *(corrected by the cure)*'), `FM superApply didn't match VERDICT SUMMARY on J[${id}]`);
    assert(md.includes("> *Superseded by the cure (the judge's line before it):* BROKEN --"), `FM blockquote missing on J[${id}]`);

    // Check kcmtGrade2024 does NOT falsely flag VERDICT SUMMARY
    const vsLine = outObj.reasoning.split('\n').find(l => l.startsWith('VERDICT SUMMARY:'));
    assert.strictEqual(pccMod.kcmtGrade2024(vsLine), false, `kcmtGrade2024 falsely triggered on ${vsLine}`);

    // Idempotency: running a second time changes nothing
    const out2 = pccMod.cureRewrite(out, true, R, j.judge_seat, { ...F0, verdict_tag: 'HELD' });
    assert.strictEqual(out2.match(/LABEL: VERDICT SUMMARY/g).length, 1, `Not idempotent on J[${id}]`);
  }

  // Negative control: J[1327] (hydrogen, BROKEN -> BROKEN) untouched!
  const j27 = j81.find(x => x.id === 1327);
  const r27 = { fields: { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, tag: 'BROKEN-1', retracted: ['none'], audit: '[AUDIT v37: TEST]', rp: [] };
  const f27 = { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  const out27 = pccMod.cureRewrite(j27.verdict_raw, true, r27, 'hydrogen', f27);
  assert(!out27.includes('VERDICT SUMMARY:'), 'Negative control J[1327] wrongly modified!');
  assert(!out27.includes('LABEL: VERDICT SUMMARY'), 'Negative control J[1327] emitted VERDICT SUMMARY audit!');

  // B1 regression: 17/17 opening BROKEN lines across 45081 + 44939 + runs_5 (plus 45020 + **BROKEN** + BROKEN:)
  const unwrapR = (vraw) => {
    const s = String(vraw || '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) { try { const o = JSON.parse(s.slice(a, b + 1)); if (o && typeof o.reasoning === 'string') return o.reasoning; } catch (e) {} }
    return extractReasoningText(s);
  };
  const j39All = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_44939/debate_judgments.json'), 'utf8'));
  const jr5All = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/runs_5_judgments.json'), 'utf8'));
  const b17 = [];
  for (const [src, arr] of [['45081', j81], ['44939', j39All], ['runs_5', jr5All]]) {
    for (const j of arr) {
      const rTxt = unwrapR(j.verdict_raw).replace(/^SUPERSEDED BY[^\n]*\n/, '');
      const hasOpenBroken = rTxt.split('\n').some(l => /^[ \t*_]*BROKEN\b/.test(l) && !/^\s*VERDICT\s+SUMMARY\s*:/i.test(l));
      if (!hasOpenBroken) continue;
      // Negative check: assert no non-opening body line in this judgment starts with BROKEN
      const bodyBrokenLines = rTxt.split('\n').filter(l => /^[ \t*_]*BROKEN\b/.test(l) && !/^\s*VERDICT\s+SUMMARY\s*:/i.test(l));
      assert.strictEqual(bodyBrokenLines.length, 1, `Expected 1 summary BROKEN line in ${src} J[${j.id}], got ${bodyBrokenLines.length}`);
      b17.push({ src, id: j.id, seat: j.judge_seat, raw: JSON.stringify({ verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, reasoning: rTxt }, null, 2) });
    }
  }
  assert.strictEqual(b17.length, 17, `Expected 17 stored judgments with opening BROKEN line across 45081+44939+runs_5, got ${b17.length}`);
  const Rheld = { fields: { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, tag: 'HELD-1', retracted: ['none'], audit: '[AUDIT v37: TEST]', rp: [] };
  const Fbroken = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  for (const item of b17) {
    const rw = pccMod.cureRewrite(item.raw, true, Rheld, item.seat, Fbroken);
    const ro = JSON.parse(rw.slice(rw.indexOf('{'), rw.lastIndexOf('}') + 1));
    assert(ro.reasoning.includes('VERDICT SUMMARY: HELD (superseded original broken summary after send-back; see RESULT and KEYSTONE)'), `B1 failed on ${item.src} J[${item.id}] (${item.seat})`);
    assert(!/^[ \t*_]*BROKEN\b/m.test(ro.reasoning), `B1 left stale BROKEN line in ${item.src} J[${item.id}]`);
    assert(rw.includes('LABEL: VERDICT SUMMARY; ORIGINAL:'), `B1 missing AUDIT v27 on ${item.src} J[${item.id}]`);
  }
  // Extra format coverage (**BROKEN** --, BROKEN:) + negative controls (lowercase/RESULT/standalone)
  for (const [hdr, shouldMatch] of [['**BROKEN** -- summary prose', true], ['BROKEN: summary prose', true], ['broken prose sentence', false], ['BROKEN', false], ['RESULT: BROKEN', false]]) {
    const synRaw = JSON.stringify({ verdict_tag: 'BROKEN', reasoning: 'POINTS\n' + hdr + '\nRESULT: end' });
    const rw = pccMod.cureRewrite(synRaw, true, Rheld, 'test', Fbroken);
    const matched = rw.includes('VERDICT SUMMARY: HELD');
    assert.strictEqual(matched, shouldMatch, `B1 pattern mismatch for "${hdr}": expected ${shouldMatch}, got ${matched}`);
  }
  console.log(`  [45081] J[1326] & J[1328] cleaned + AUDIT v27 preserved + FM rendered; J[1327] untouched; B1 ${b17.length}/${b17.length} stored + 5 synthetic controls PASS`);
});

// =========================================================================
// 5. BUG-45081-5 (Parsers, __RL, E-ANS Exclusion, R398 Across 45081/44939/45020/runs_5)
// =========================================================================
check('5_bug45081_5_parsers_enforcer_and_r398', () => {
  // Compile __RL from candidate LIB lines 240..328
  const candRL = (new Function(candParts.lines.slice(240, 329).join('\n') + '\nreturn __RL;'))();
  const baseRL = (new Function(baseParts.lines.slice(240, 329).join('\n') + '\nreturn __RL;'))();

  const hLine = 'ANSWER CHECK: Matthew 1:25 -- [CR3] -- UNPROVEN, not a witness per ledger (ruling 398) -- MEANS: "knew her not till birth bounds the knowing after the taking" -- ANSWER: "The clause follows \\"took unto him his wife\\" (Matthew 1:24). Genesis 4:1 is the means: a husband knew his wife, and she conceived. That means stands where she is already \\"Mary thy wife\\" (Matthew 1:20), before this withheld span. The 1:25 clause is the abstinence after the taking. It fits the link." -- MISSES (Commitment 8) -- "And knew her not till she had brought forth her firstborn son:"';
  const br = baseRL.readLine(hLine), cr = candRL.readLine(hLine);
  assert.strictEqual(br.f.grade, 'UNPROVEN');
  assert.strictEqual(br.f.means, undefined);
  assert.strictEqual(cr.f.unprovenPrefix, true);
  assert.strictEqual(cr.f.grade, 'MISSES');
  assert(cr.f.means && cr.f.means.includes('knew her not till birth'));
  assert(cr.f.answer && cr.f.answer.includes('Genesis 4:1'));

  // Test LIB[2973] AC/__AC2, LIB[2508], LIB[2648] across all 864 stored ANSWER CHECK lines
  const jebSrc = C.rebuild(candParts.lines, candParts.map['Judge Enforcer Build']);
  const acStart = jebSrc.indexOf('const N=s=>'), acEnd = jebSrc.indexOf('const AG=[];');
  const acMod = (new Function('const wnOff390=s=>s;\n' + jebSrc.slice(acStart, acEnd) + '\nreturn { AC, __ac2 };'))();

  const eb7Match = candParts.lines[2508].split('\n')[0].match(/const __AC=(\/.+?\/[a-z]*);/)[1];
  const sbrMatch = candParts.lines[2648].split('\n')[0].match(/const AC=(\/.+?\/[a-z]*);/)[1];
  const eb7AC = eval(eb7Match), sbrAC = eval(sbrMatch);
  assert(hLine.match(acMod.AC) && acMod.__ac2(hLine) && eb7AC.test(hLine) && sbrAC.test(hLine), 'Candidate AC regexes failed on Hydrogen M1:25');

  const j81 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45081/debate_judgments.json'), 'utf8'));
  const j39 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_44939/debate_judgments.json'), 'utf8'));
  const j20 = ['judge_slot1_qwen4max_content.txt', 'judge_slot2_minimax4_content.txt'].map((fn, idx) => {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45020', fn), 'utf8'));
    return { id: '45020_' + (idx + 1), judge_seat: idx === 0 ? 'qwen4max' : 'minimax4', verdict_raw: typeof raw === 'string' ? raw : JSON.stringify(raw) };
  });
  const jr5 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/runs_5_judgments.json'), 'utf8'));

  // Verify Judge Enforcer Build op5: excludes UNPROVEN-prefixed line from AG while keeping all other 45081 lines
  const agBase = (new Function('const wnOff390=s=>s; const judges=[{seat:"hydrogen",t:' + JSON.stringify(extractReasoningText(j81.find(x => x.id === 1327).verdict_raw)) + '}];\n' + baseParts.lines.slice(2972, 2979).join('\n') + '\nreturn AG;'))();
  const agCand = (new Function('const wnOff390=s=>s; const judges=[{seat:"hydrogen",t:' + JSON.stringify(extractReasoningText(j81.find(x => x.id === 1327).verdict_raw)) + '}];\n' + candParts.lines.slice(2972, 2979).join('\n') + '\nreturn AG;'))();
  assert(!agCand.some(g => /Matthew 1:25/i.test(g.verse) && g.rk === 'CR3'), 'Judge Enforcer Build AG should exclude UNPROVEN M1:25 press');
  assert.strictEqual(agBase.length, agCand.length, 'Hydrogen non-UNPROVEN AG count drifted!');

  for (const [label, arr, expMin] of [['45081', j81, 136], ['44939', j39, 33], ['45020', j20, 87], ['runs_5', jr5, 546]]) {
    let tot = 0, matched = 0, rlOk = 0;
    for (const j of arr) {
      for (const rawL of extractReasoningText(j.verdict_raw).split('\n')) {
        const l = rawL.replace(/^[\s*\-•]+/, '');
        if (!/^ANSWER CHECK:/.test(l)) continue;
        tot++;
        if (l.match(acMod.AC) || acMod.__ac2(l)) matched++;
        const r = candRL.readLine(l.replace(/[*_`]+/g, '').trim().replace(/^[\-\*•>#\s]+/, ''));
        if (r && r.f) rlOk++;
      }
    }
    assert(matched >= expMin, `${label} AC/__ac2 regression: ${matched} < ${expMin}`);
    console.log(`  [${label}] AC/__ac2=${matched}/${tot}, __RL=${rlOk}/${tot}`);
  }

  // Test rebuilt R398 from Send Back Build context!
  const sbbSrc = C.rebuild(candParts.lines, candParts.map['Send Back Build']);
  const cutSbb = sbbSrc.indexOf('const PASS=$input.first().json;');
  const sbR398 = (new Function(sbbSrc.slice(0, cutSbb) + '\nreturn { R398 };'))().R398;

  // Test R398 on run_45081
  const r81 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45081/debate_results_row.json'), 'utf8'));
  // Actual run_45081 rounds following workflow RND=F=>({CR1:F.cr1,DR1:F.gr1,CR2:F.cr2,DR2:F.gr2,CR3:F.cr3,DR3:F.dr3,CR4:F.cr4,DR4:F.dr4})
  const r81Rounds = {
    CR1: r81.claude_r1 || '',
    DR1: r81.engine_r1 || '',
    CR2: r81.claude_r2 || '',
    DR2: r81.engine_r2 || '',
    CR3: r81.engine_r3 || '',
    DR3: r81.challenger_r3 || '',
    CR4: r81.defender_r4 || '',
    DR4: r81.challenger_r4 || '',
  };

  const h81_1326 = sbR398.check(j81.find(x => x.id === 1326).verdict_raw, r81Rounds);
  const h81_1327 = sbR398.check(j81.find(x => x.id === 1327).verdict_raw, r81Rounds);
  const h81_1328 = sbR398.check(j81.find(x => x.id === 1328).verdict_raw, r81Rounds);
  assert.strictEqual(h81_1326.length, 0, 'False positive on J[1326]');
  assert.strictEqual(h81_1328.length, 0, 'False positive on J[1328]');
  assert.strictEqual(h81_1327.length, 1, `Expected 1 hit on J[1327], got ${h81_1327.length}`);
  assert(h81_1327[0].ref.includes('Matthew 1:25') && h81_1327[0].grade === 'MISSES');
  console.log('  [45081 R398] 1326=0, 1327=1 (Matthew 1:25 [CR3] MISSES), 1328=0');

  // Test R398 on run_44939
  const rd39 = {
    CR1: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r1.txt'), 'utf8'),
    DR1: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r1.txt'), 'utf8'),
    CR2: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r2.txt'), 'utf8'),
    DR2: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r2.txt'), 'utf8'),
    CR3: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r3.txt'), 'utf8'),
    DR3: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r3.txt'), 'utf8'),
    CR4: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/defender_r4.txt'), 'utf8'),
    DR4: fs.readFileSync(path.join(ROOT, 'inputs/run_44939/challenger_r4.txt'), 'utf8'),
  };
  for (const j of j39) {
    assert.strictEqual(sbR398.check(j.verdict_raw, rd39).length, 0, `44939 FP on ${j.judge_seat}`);
  }

  // Test R398 on run_45020
  const rd20 = {
    CR1: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/claude_r1.txt'), 'utf8'),
    DR1: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/engine_r1.txt'), 'utf8'),
    CR2: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/claude_r2.txt'), 'utf8'),
    DR2: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/engine_r2.txt'), 'utf8'),
    CR3: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/engine_r3.txt'), 'utf8'),
    DR3: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/challenger_r3.txt'), 'utf8'),
    CR4: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/defender_r4.txt'), 'utf8'),
    DR4: fs.readFileSync(path.join(ROOT, 'inputs/run_45020/challenger_r4.txt'), 'utf8'),
  };
  for (const j of j20) {
    assert.strictEqual(sbR398.check(j.verdict_raw, rd20).length, 0, `45020 FP on ${j.judge_seat}`);
  }

  // Test R398 on runs_5
  const r5Rounds = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/runs_5_rounds.json'), 'utf8'));
  const r5ByTok = Object.fromEntries((Array.isArray(r5Rounds) ? r5Rounds : [r5Rounds]).map(x => [x.run_token, x]));
  for (const j of jr5) {
    const rw = r5ByTok[j.run_token];
    const rds = rw ? {
      CR1: rw.defender_r1 || rw.claude_r1 || '',
      DR1: rw.challenger_r1 || rw.engine_r1 || '',
      CR2: rw.defender_r2 || rw.claude_r2 || '',
      DR2: rw.challenger_r2 || rw.engine_r2 || '',
      CR3: rw.defender_r3 || rw.engine_r3 || '',
      DR3: rw.challenger_r3 || rw.claude_r3 || '',
      CR4: rw.defender_r4 || rw.engine_r4 || '',
      DR4: rw.challenger_r4 || rw.claude_r4 || '',
    } : {};
    assert.strictEqual(sbR398.check(j.verdict_raw, rds).length, 0, `runs_5 FP on ${j.run_token}/${j.judge_seat}`);
  }
  console.log('  [44939 + 45020 + runs_5 R398] 0 false positives across all 20 judgments');

  // Synthetic R398.check + R398.cure + sbApply2024 end-to-end test
  const fakeR = {
    DR1: 'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: before they came together, she was found with child of the Holy Ghost."\nLuke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary."',
    DR2: `UNSUPPORTED-L4 PREMISES\n1. STEP: x -- ASSUMES: y\nPRESSED WITH:\nMatthew 1:25 "And knew her not till she had brought forth her firstborn son:" -- MEANS: "knew her not till birth"\nMatthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." -- MEANS: "found with child is placed before coming together with cause of the Holy Ghost" -- [L2] synerchomai (to convene, associate with, cohabit conjugally) | [L3] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary." | PROVEN IN [DR1]`,
  };
  // Silent UNPROVEN (judge omitted UNPROVEN tag, yet Matthew 1:25 has no MEANS/L2/L3 -> UNPROVEN in ledger!)
  const silentLine = 'ANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "none" -- ANSWER: "abc" -- MISSES -- "not"';
  const synHits = sbR398.check(silentLine, fakeR);
  assert.strictEqual(synHits.length, 1, 'Silent ledger UNPROVEN graded MISSES not caught!');
  assert.strictEqual(sbR398.check('ANSWER CHECK: Matthew 1:18 -- [CR3] -- MEANS: "found with child is placed before coming together" -- ANSWER: "abc" -- MISSES -- "no"', fakeR).length, 0, 'PROVEN press wrongly flagged!');

  const itObj = { r398: synHits[0], line: h81_1327[0].line };
  assert.strictEqual(sbR398.cure(itObj, { ans: 'KEEP', why: 'keep' }, { R: fakeR }).status, 'UNCURED');
  assert.strictEqual(sbR398.cure(itObj, { ans: 'CHANGE', to: silentLine, why: 'still misses' }, { R: fakeR }).status, 'UNCURED');
  const curedLine = 'ANSWER CHECK: Matthew 1:25 -- [CR3] -- UNPROVEN, not a witness per ledger (ruling 398) -- MEANS: "knew her not till birth" -- ANSWER: "The clause follows took unto him his wife." -- UNPROVEN (Commitment 5)';
  assert.strictEqual(sbR398.cure(itObj, { ans: 'CHANGE', to: curedLine, why: 'per ruling 398' }, { R: fakeR }).status, 'CURED');

  // Verify sbApply2024 accepts curedLine replacement on J[1327]!
  const gbMod = (() => {
    const s = C.rebuild(candParts.lines, candParts.map['Gate Build']);
    return (new Function('const $ = () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }); const wnOff390 = s => String(s||"").replace(/\\[working not[^\\]]*\\]/gi, "");\n' + s.slice(0, s.indexOf('const PB0=')) + '\nreturn { sbApply2024 };'))();
  })();
  const sbRes = gbMod.sbApply2024('hydrogen', j81.find(x => x.id === 1327).verdict_raw, { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [{ sid: 'S1', rule: 'E-R398', ans: 'CHANGE', line: h81_1327[0].line, to: curedLine }], r81Rounds);
  assert(sbRes && sbRes.applied.includes('S1'), 'sbApply2024 failed to apply E-R398 CHANGE TO on J[1327]');

  // B2 regression: Alt Send Back Record & R2 Alt Send Back Record fallback order (R2 Alt Seated -> Alt Seated -> Panel Cure Check)
  const testAltFallback = (nodeName, buildNode, passNode, seatedNode, seatName, r2Executed) => {
    const src = C.rebuild(candParts.lines, candParts.map[nodeName]);
    const nodes = {
      [passNode]: { alt_needed: false }, // deliberately omit PASS.bodies to trigger fallback!
      [buildNode]: [{ run_token: 'rt_b2', seat: seatName, api_model: 'm', body: { messages: [] }, msg: 'fix', items: [{ sid: 'S1', rule: 'E-R398', item: 'ANSWER CHECK Matthew 1:25 [CR3]', line: h81_1327[0].line, reason: 'unproven', r398: synHits[0] }] }],
      'Panel Cure Check': { bodies: [JSON.stringify({ payload: { judge_seat: 'qwen4max', verdict_raw: 'Q', drv_uncured: 0 } })] },
      'Alt Seated': { bodies: [JSON.stringify({ payload: { judge_seat: 'neon', verdict_raw: 'NEON_RAW', drv_uncured: 0 } })] },
      'R2 Alt Seated': r2Executed ? { bodies: [JSON.stringify({ payload: { judge_seat: 'argon', verdict_raw: 'ARGON_RAW', drv_uncured: 0 } })] } : null,
      'Panel Cure Normalize 1': { cure: { rounds: fakeR } },
    };
    const out = runNode(src, { inputAll: [{ choices: [{ message: { content: 'SENDBACK S1: KEEP -- trying keep on proven issue' } }] }], nodes })[0].json;
    assert.strictEqual(out.alt_needed, true, `${nodeName} alt_needed should be true`);
    assert.strictEqual(out.sendback.r398_counted.length, 1, `${nodeName} expected 1 r398_counted entry, got ${out.sendback.r398_counted.length}`);
    assert.strictEqual(out.sendback.r398_counted[0].seat, seatName, `${nodeName} picked wrong seat! Got ${out.sendback.r398_counted[0].seat} instead of ${seatName}`);
    const pld = JSON.parse(out.bodies[0]).payload;
    assert.strictEqual(pld.judge_seat, seatName);
    assert.strictEqual(pld.drv_uncured, 1);
    assert(pld.verdict_raw.includes('[AUDIT v45: UNPROVEN PRESS UNCURED (pkgR398; ruling 398) -- SEAT: ' + seatName), `${nodeName} missing AUDIT v45 on ${seatName}`);
  };
  testAltFallback('Alt Send Back Record', 'Alt Send Back Build', 'Alt Judge Enforcer Record', 'Alt Seated', 'neon', false);
  testAltFallback('R2 Alt Send Back Record', 'R2 Alt Send Back Build', 'R2 Alt Judge Enforcer Record', 'R2 Alt Seated', 'argon', true);
  console.log('  [B2 SBR Fallback] Alt SBR -> Alt Seated (neon), R2 Alt SBR -> R2 Alt Seated (argon) over already-executed Panel Cure Check');
});

// =========================================================================
// 6. WALL-14161 (3a-3d + 4e Oracle-only isolation, 0 topic-specific words)
// =========================================================================
check('6_wall14161_oracle_only_and_neutrality', () => {
  const iwgBase = nodeByName(baseWf, 'Init with Guards').parameters.jsCode;
  const iwgCand = nodeByName(candWf, 'Init with Guards').parameters.jsCode;

  const evalIWG = (code, dProf, cProf, isBase) => {
    return runNode(code, {
      slCode: nodeByName(isBase ? baseWf : candWf, 'Shared Library').parameters.jsCode,
      inputFirst: { topic: 'TEST TOPIC', dpos: 'YES', cpos: 'NO', defender_profile: dProf, challenger_profile: cProf },
      nodes: {
        'Init Seats': {
          run_token: 'rt_test', topic: 'TEST TOPIC', dpos: 'YES', cpos: 'NO',
          defender: { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', profile: dProf },
          challenger: { seat: 'spark', fam: 'spark', api_model: 'muse-spark-1.3', profile: cProf },
          panel_order: ['qwen4max', 'hydrogen', 'minimax4'],
        },
        'Resolve Seats': { gt: '', tt: '', gl: [] },
        'Retrieve Held Conclusions': [],
        'Get Guards': [{ rule_num: 1, subject: 'G1', rule: 'guard rule 1' }],
        'Get Text Guards': [],
      },
    })[0].json;
  };

  const bPlain = evalIWG(iwgBase, 'plain', 'plain', true);
  const cPlain = evalIWG(iwgCand, 'plain', 'plain', false);
  assert.strictEqual(cPlain.dsys, bPlain.dsys, 'Plain defender dsys modified! Violates Ruling 383!');
  assert.strictEqual(cPlain.csys, bPlain.csys, 'Plain challenger csys modified!');

  const bOra = evalIWG(iwgBase, 'oracle', 'plain', true);
  const cOra = evalIWG(iwgCand, 'oracle', 'plain', false);
  assert.strictEqual(cOra.csys, bOra.csys, 'Challenger csys modified!');
  const diffSys = cOra.dsys.length - bOra.dsys.length;
  assert(cOra.dsys.includes('PRESSED-WORD ANSWER AND ROUND DISCIPLINE.'), 'Missing 3a');
  assert(cOra.dsys.includes("(such as a connective like 'for' or 'therefore', or a question in that verse)"), 'Missing coordinator exact 3a phrase');
  assert(cOra.dsys.includes('COMPLETE SERVED FOOTING.'), 'Missing 3b');
  assert(cOra.dsys.includes('GUARDED LEXICON SELECTION.'), 'Missing 3c');
  assert(cOra.dsys.includes('PAIRED ORIGINAL-WORD NAMING.'), 'Missing 3d');

  // Verify 0 topic-specific doctrine words & 0 em/en dashes in __ORACLE_R41 & D3/D4 4e additions
  const oraStart = cOra.dsys.indexOf('\n\nPRESSED-WORD ANSWER AND ROUND DISCIPLINE.');
  const oraBlock = cOra.dsys.slice(oraStart, cOra.dsys.indexOf('\n\nINLINE [L4] FOOTING.'));
  assert(!/[\u2014\u2013]/.test(oraBlock), 'Em/en dash in __ORACLE_R41');
  for (const w of ['Joseph', 'Mary', 'David', 'Holy Ghost', 'sperma', 'ginosko', 'Luke', 'Matthew', 'Romans', 'Isaiah', 'virgin', 'Jesus', 'Christ']) {
    assert(!new RegExp('\\b' + w + '\\b', 'i').test(oraBlock), `Doctrinal/topic word "${w}" found in __ORACLE_R41`);
  }

  // Verify D3 Build & D4 Build 4e changes affect ONLY profile==='oracle'
  const d3Base = nodeByName(baseWf, 'D3 Build').parameters.jsCode;
  const d3Cand = nodeByName(candWf, 'D3 Build').parameters.jsCode;
  const d4Base = nodeByName(baseWf, 'D4 Build').parameters.jsCode;
  const d4Cand = nodeByName(candWf, 'D4 Build').parameters.jsCode;

  const evalD3 = (code, prof, isBase) => {
    const seats = { run_token: 'rt', topic: 'T', dpos: 'YES', cpos: 'NO', defender: { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', profile: prof }, challenger: { seat: 'spark', fam: 'spark', api_model: 'muse-spark-1.3', profile: 'plain' } };
    const out = runNode(code, {
      slCode: nodeByName(isBase ? baseWf : candWf, 'Shared Library').parameters.jsCode,
      nodes: {
        'Init Seats': seats,
        'Resolve Seats': seats,
        'Init with Guards': { dsys: 'SYS', topic: 'T', run_token: 'rt' },
        'D1 Extract': { raw: 'D1' },
        'C1B Extract': { raw: 'C1B' },
        'C2B Extract': { raw: 'C2B' },
        'D2 Build': { call: { body: { messages: [{ role: 'user', content: 'D1' }] } } },
        'D2B Extract': { raw: 'D2B' },
      },
    })[0].json;
    return out.call.body.messages.slice(-1)[0].content;
  };
  assert.strictEqual(evalD3(d3Cand, 'plain', false), evalD3(d3Base, 'plain', true), 'D3 plain changed!');
  const d3Delta = evalD3(d3Cand, 'oracle', false).length - evalD3(d3Base, 'oracle', true).length;
  assert.strictEqual(d3Delta, 101, `D3 oracle delta expected 101, got ${d3Delta}`);

  const evalD4 = (code, prof, isBase) => {
    const seats = { run_token: 'rt', topic: 'T', dpos: 'YES', cpos: 'NO', defender: { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', profile: prof }, challenger: { seat: 'spark', fam: 'spark', api_model: 'muse-spark-1.3', profile: 'plain' } };
    const out = runNode(code, {
      slCode: nodeByName(isBase ? baseWf : candWf, 'Shared Library').parameters.jsCode,
      nodes: {
        'Init Seats': seats,
        'Resolve Seats': seats,
        'Init with Guards': { dsys: 'SYS', topic: 'T', run_token: 'rt' },
        'D1 Extract': { raw: 'D1' },
        'C1B Extract': { raw: 'C1B' },
        'D2B Extract': { raw: 'D2B' },
        'C2B Extract': { raw: 'C2B' },
        'C3B Extract': { raw: 'C3B' },
        'D3 Build': { call: { body: { messages: [{ role: 'user', content: 'D1' }] } } },
        'D3B Extract': { raw: 'D3B' },
      },
    })[0].json;
    return out.call.body.messages.slice(-1)[0].content;
  };
  assert.strictEqual(evalD4(d4Cand, 'plain', false), evalD4(d4Base, 'plain', true), 'D4 plain changed!');
  const d4Delta = evalD4(d4Cand, 'oracle', false).length - evalD4(d4Base, 'oracle', true).length;
  assert.strictEqual(d4Delta, 150, `D4 oracle delta expected 150, got ${d4Delta}`);

  console.log(`  [WALL-14161] InitWithGuards=+${oraBlock.length}c, D3=+${d3Delta}c, D4=+${d4Delta}c (total Oracle=+${oraBlock.length + d3Delta + d4Delta}c; Plain=+0c)`);
});

console.log(`\nALL ${passed}/6 REV41 TEST SUITES PASSED`);
