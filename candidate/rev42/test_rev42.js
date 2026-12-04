#!/usr/bin/env node
'use strict';
/**
 * Exhaustive offline VM replay & regression suite for Revision 42 (candidate/rev42/).
 * Exercises all 5 stacked packages against REAL Run 45137 & Run 45081 fixtures plus
 * positive/negative controls, WRONG-IF checks, and byte-exact revert verification.
 * Strictly offline: zero network, zero n8n, zero DB writes.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = __dirname;
const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev41_readback.json');
const CAND_MAIN = path.join(OUT, 'wf_main_rev42_candidate.json');
const MANIFEST_PATH = path.join(OUT, 'manifest.json');

const baseWf = C.loadWorkflow(fs.readFileSync(BASE_MAIN, 'utf8')).wf;
const candWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN, 'utf8')).wf;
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

function runCode(code, env) {
  const nodesMap = env.nodes || {};
  const ctx = {
    $input: {
      first: () => ({ json: env.inputFirst !== undefined ? env.inputFirst : (env.inputAll && env.inputAll[0]) || {} }),
      all: () => (env.inputAll || (env.inputFirst !== undefined ? [env.inputFirst] : [])).map(j => ({ json: j })),
    },
    $execution: { id: env.execId || 'exec_rev42_test', customData: { set: () => {}, get: () => null } },
    $: (name) => {
      const has = Object.prototype.hasOwnProperty.call(nodesMap, name) && nodesMap[name] !== null && nodesMap[name] !== undefined;
      const val = has ? nodesMap[name] : null;
      return {
        isExecuted: name === 'Shared Library' ? true : has,
        params: name === 'Shared Library'
          ? { jsCode: env.slCode || nodeByName(candWf, 'Shared Library').parameters.jsCode }
          : (env.paramsMap && env.paramsMap[name]) || {},
        first: () => ({ json: Array.isArray(val) ? val[0] : val }),
        all: () => (Array.isArray(val) ? val : val ? [val] : []).map(j => ({ json: j })),
      };
    },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
  };
  vm.createContext(ctx);
  const res = vm.runInContext('(async function(){\n' + code + '\n})()', ctx);
  // Note: all tested nodes are synchronous or return Promises; handle synchronous cleanly via flag or eval
  return res;
}

function runSyncCode(code, env) {
  const nodesMap = env.nodes || {};
  const ctx = {
    $input: {
      first: () => ({ json: env.inputFirst !== undefined ? env.inputFirst : (env.inputAll && env.inputAll[0]) || {} }),
      all: () => (env.inputAll || (env.inputFirst !== undefined ? [env.inputFirst] : [])).map(j => ({ json: j })),
    },
    $execution: { id: env.execId || 'exec_rev42_test', customData: { set: () => {}, get: () => null } },
    $: (name) => {
      const has = Object.prototype.hasOwnProperty.call(nodesMap, name) && nodesMap[name] !== null && nodesMap[name] !== undefined;
      const val = has ? nodesMap[name] : null;
      return {
        isExecuted: name === 'Shared Library' ? true : has,
        params: name === 'Shared Library'
          ? { jsCode: env.slCode || nodeByName(candWf, 'Shared Library').parameters.jsCode }
          : (env.paramsMap && env.paramsMap[name]) || {},
        first: () => ({ json: Array.isArray(val) ? val[0] : val }),
        all: () => (Array.isArray(val) ? val : val ? [val] : []).map(j => ({ json: j })),
      };
    },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
  };
  vm.createContext(ctx);
  const res = vm.runInContext('(function(){\n' + code + '\n})()', ctx);
  return res === undefined ? undefined : JSON.parse(JSON.stringify(res));
}

async function runAsyncCode(code, env) {
  const r = await runCode(code, env);
  return r === undefined ? undefined : JSON.parse(JSON.stringify(r));
}

function runSubPrep(subPath, prepNodeName, inputObj) {
  const wf = C.loadWorkflow(fs.readFileSync(subPath, 'utf8')).wf;
  const code = nodeByName(wf, prepNodeName).parameters.jsCode;
  return runSyncCode(code, { inputFirst: inputObj })[0].json;
}

// Extract helper block from MAP Alternate Merge 1 (which includes sbApply2024, cureRewrite, rcLines, wnOff390, rd386, etc.)
function buildSbEnv(parts) {
  const src = C.rebuild(parts.lines, parts.map['Alternate Merge 1']);
  const amIdx = src.indexOf("const AM=$('Alternate Merge Seat').first().json;");
  const tailIdx = src.indexOf('\nfunction wnOff390(');
  assert(amIdx > 0 && tailIdx > amIdx, 'Could not locate AM1 execution boundary in Alternate Merge 1');
  const head = src.slice(0, amIdx);
  const hoisted = src.slice(tailIdx);
  const cleanBody = head + '\nreturn { sbApply2024, cureRewrite, rcLines };\n})();\nreturn __CSPOUT;\n' + hoisted;
  const ctx = {
    $: () => ({ isExecuted: false, params: { jsCode: '' }, first: () => ({ json: {} }), all: () => [] }),
    $execution: { customData: { set: () => {}, get: () => null } },
    Date, RegExp, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, Error, parseInt, parseFloat, isNaN, isFinite,
  };
  vm.createContext(ctx);
  return vm.runInContext('(function(){\n' + cleanBody + '\n})()', ctx);
}

const r45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45137', 'debate_results.json'), 'utf8'));
const dlog45137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45137', 'debate_enforcer_log.json'), 'utf8'));
const r45081 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45081', 'debate_results_row.json'), 'utf8'));

const F45137 = {
  cr1: r45137.claude_r1,
  cr2: r45137.claude_r2,
  cr3: r45137.engine_r3,
  cr4: r45137.defender_r4,
  gr1: r45137.engine_r1,
  gr2: r45137.engine_r2,
  dr3: r45137.challenger_r3,
  dr4: r45137.challenger_r4,
};

const F45081 = {
  cr1: r45081.claude_r1,
  cr2: r45081.claude_r2,
  cr3: r45081.engine_r3,
  cr4: r45081.defender_r4,
  gr1: r45081.engine_r1,
  gr2: r45081.engine_r2,
  dr3: r45081.challenger_r3,
  dr4: r45081.challenger_r4,
};

(async () => {
  // =========================================================================
  // 1. Structural, Packaging, Hygiene & Child Compatibility Checks
  // =========================================================================
  check('1_structural_and_packaging_all_pass', () => {
    assert.strictEqual(baseWf.nodes.length, 504);
    assert.strictEqual(candWf.nodes.length, 508);
    assert.strictEqual(candParts.lines.length, 3953);
    assert.strictEqual(manifest.main.unpack_checks.V1_roundtrip_bytes_identical, true);
    assert.strictEqual(manifest.main.unpack_checks.V1b_idx_matches_exact_offsets, true);
    assert.strictEqual(manifest.main.unpack_checks.V2_header_sha_matches, true);
    assert.strictEqual(manifest.main.unpack_checks.V2b_header_linecount_matches, true);
    assert.strictEqual(manifest.main.unpack_checks.V3_all_map_entries_rebuild_to_n, true);
    assert.strictEqual(manifest.main.unpack_checks.V4a_all_map_sources_compile, true);
    assert.strictEqual(manifest.main.unpack_checks.V4b_all_code_nodes_compile, true);
    assert.strictEqual(manifest.main.unpack_checks.V5_all_stubs_rebuild, true);
    assert.strictEqual(manifest.main.revert_roundtrip_exact, true);
    assert.strictEqual(manifest.child_workflow_checked.edits_required, 0);
    assert.strictEqual(manifest.child_workflow_checked.unpack_against_cand_main.V4b_all_code_nodes_compile, true);
    assert.strictEqual(manifest.child_workflow_checked.unpack_against_cand_main.V5_all_stubs_rebuild, true);
    for (const pkg of ['bug45137_1', 'bug45137_2', 'bug45137_3', 'wall14197_5a', 'wall14197_4_4b_1189']) {
      assert(fs.existsSync(path.join(OUT, `revert_pkg_${pkg}.json`)), `missing revert_pkg_${pkg}.json`);
    }
    assert(fs.existsSync(path.join(OUT, 'revert_main_rev42_all.json')));
    assert(fs.existsSync(path.join(OUT, 'ops_main_rev42.json')));
  });

  // =========================================================================
  // 2. BUG-45137-1: Gemini Single-Part Normalization + 1500s Timeouts
  // =========================================================================
  check('2a_bug45137_1_agr_sb_merges_gemini_parts_into_single_part', () => {
    const gemBody = () => ({
      systemInstruction: { parts: [{ text: 'SYS' }] },
      contents: [
        { role: 'user', parts: [{ text: 'POSTURE FOR ACCEPTANCE\n...' }] },
        { role: 'model', parts: [{ text: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.' }] },
        { role: 'user', parts: [{ text: 'DEBATE TRANSCRIPT\n...' }] },
      ],
    });
    const runAgr = (src) => runSyncCode(
      src.slice(src.indexOf('const __AGR_TXT='), src.indexOf('const __MT=')) + '\nreturn __AGR_SB([{json:{body:b}}])[0].json.body;',
      { inputFirst: {} }
    );
    const libAltBase = C.rebuild(baseParts.lines, baseParts.map['Alternate Build']);
    const libAltCand = C.rebuild(candParts.lines, candParts.map['Alternate Build']);
    const sliceAgr = s => s.slice(s.indexOf('const __AGR_TXT='), s.indexOf('const __MT='));
    for (const [label, baseSrc, candSrc] of [
      ['LIB(__AGR_SB via Alternate Build)', sliceAgr(libAltBase), sliceAgr(libAltCand)],
      ['Panel Build', sliceAgr(nodeByName(baseWf, 'Panel Build').parameters.jsCode), sliceAgr(nodeByName(candWf, 'Panel Build').parameters.jsCode)],
      ['Reserve Build', sliceAgr(nodeByName(baseWf, 'Reserve Build').parameters.jsCode), sliceAgr(nodeByName(candWf, 'Reserve Build').parameters.jsCode)],
      ['Build Independent Verdict', sliceAgr(nodeByName(baseWf, 'Build Independent Verdict').parameters.jsCode), sliceAgr(nodeByName(candWf, 'Build Independent Verdict').parameters.jsCode)],
    ]) {
      const ctxB = { b: gemBody(), JSON, Array, Object, String, RegExp, WeakSet };
      vm.createContext(ctxB);
      const outB = vm.runInContext(baseSrc + '\n__AGR_SB([{json:{body:b}}]);', ctxB);
      const ctxC = { b: gemBody(), JSON, Array, Object, String, RegExp, WeakSet };
      vm.createContext(ctxC);
      const outC = vm.runInContext(candSrc + '\n__AGR_SB([{json:{body:b}}]);', ctxC);
      assert.strictEqual(outB[0].json.body.contents[2].parts.length, 2, `${label} base should have 2 parts`);
      assert.strictEqual(outC[0].json.body.contents[2].parts.length, 1, `${label} cand must merge into 1 part`);
      assert.strictEqual(
        outC[0].json.body.contents[2].parts[0].text,
        outB[0].json.body.contents[2].parts.map(p => p.text).join(''),
        `${label} merged text must equal concatenated text byte-for-byte`
      );
    }
  });

  check('2b_bug45137_1_all_4_subworkflows_canonicalize_gemini_parts_and_timeouts', () => {
    const subs = [
      ['direct', 'wf_direct_rev42.json', 'Prepare Direct Request', 'Direct Call ', true],
      ['cure', 'wf_cure_rev42.json', 'Prepare Cure Request', 'Cure Call ', true],
      ['ppj', 'wf_ppj_rev42.json', 'Prepare PPJ Request', 'Call ', false],
      ['early_alt', 'wf_early_alt_rev42.json', 'Prepare Early Alt Request', null, false],
    ];
    const wrapFor = (tag, bodyObj) => {
      const m = 'google/gemini-4-hydrogen';
      if (tag === 'direct') return { fam: 'gemini', model: m, body: bodyObj, cache_key: 'RT:judge:argon', conv_id: 'odv1-e1', stage: 'reserve' };
      if (tag === 'cure') return { route: 2, api_model: m, body: bodyObj, parent_exec: 'e1', item: { run_token: 'RT', seat: 'argon' } };
      if (tag === 'ppj') return { body: { ppj_provider: 'gemini', ppj_slot: 2, api_model: m, body: bodyObj, run_token: 'RT', seat: 'argon', conv_id: 'odv1-e1', ppj_nonce: 'n1' } };
      if (tag === 'early_alt') return { alt: { fam: 'gemini', api_model: m, body: bodyObj, seat: 'argon' }, early: { alt_seat: 'argon', api_model: m, run_token: 'RT', exec: 'e1' } };
      throw new Error(tag);
    };
    for (const [tag, fname, pnode, httpPfx, checkTo] of subs) {
      const wfPath = path.join(OUT, fname);
      const splitBody = {
        systemInstruction: { parts: [{ text: 'SYS' }] },
        contents: [
          { role: 'user', parts: [{ text: 'POSTURE' }] },
          { role: 'model', parts: [{ text: 'ACCEPT' }] },
          { role: 'user', parts: [{ text: 'TRANSCRIPT\n' }, { text: 'AGREEMENT TAIL' }] },
        ],
        generationConfig: { maxOutputTokens: 16000, temperature: 0 },
      };
      const mergedBody = JSON.parse(JSON.stringify(splitBody));
      mergedBody.contents[2].parts = [{ text: 'TRANSCRIPT\nAGREEMENT TAIL' }];
      const rSplit = runSubPrep(wfPath, pnode, wrapFor(tag, splitBody));
      const rMerged = runSubPrep(wfPath, pnode, wrapFor(tag, mergedBody));
      assert.strictEqual(rSplit.req_body.contents[2].parts.length, 1, `${tag} must canonicalize to 1 part`);
      assert.strictEqual(JSON.stringify(rSplit.req_body), JSON.stringify(rMerged.req_body), `${tag} split vs merged must serialize identically`);

      const swf = C.loadWorkflow(fs.readFileSync(wfPath, 'utf8')).wf;
      if (checkTo) {
        const httpNodes = swf.nodes.filter(n => n.type === 'n8n-nodes-base.httpRequest' && n.name.startsWith(httpPfx));
        assert.strictEqual(httpNodes.length, 9, `${tag} expected 9 LLM HTTP nodes`);
        for (const hn of httpNodes) {
          assert.strictEqual(hn.parameters.options.timeout, 1500000, `${tag} ${hn.name} timeout must be 1500000`);
        }
      }
    }
  });

  // =========================================================================
  // 3. BUG-45137-2: sbApply2024 RESULT/STANDING Parity (E-PREM LIB[3200] cut per WALL-14219)
  // =========================================================================
  check('3a_bug45137_2_lib3200_untouched_cut_per_wall14219', () => {
    assert.strictEqual(candParts.lines[3200], baseParts.lines[3200], 'LIB[3200] must be completely untouched in rev42 v2 (LINK-ROUND BINDING cut)');
    const jecBase = C.rebuild(baseParts.lines, baseParts.map['Judge Enforcer Build']);
    const jecCand = C.rebuild(candParts.lines, candParts.map['Judge Enforcer Build']);
    assert.strictEqual(jecCand, jecBase, 'Judge Enforcer Build must match base byte-for-byte');
  });

  check('3b_bug45137_2_sbapply_fixes_run45137_1331_stale_result_trailer', () => {
    const j1331 = fs.readFileSync(path.join(ROOT, 'inputs', 'run_45137', 'judgment_1331_chatgpt.txt'), 'utf8');
    // Construct minimal parsed judgment text matching state BEFORE S1/S4/S5/S6 moved CHALLENGE STANDING 6 -> 3
    // Specifically take the JSON reasoning of 1331 with the exact RESULT line written by cureRecompute (`BROKEN-1, CHALLENGE STANDING COLLAPSED.`)
    // and CHALLENGE STANDING: COLLAPSED, applying a CHANGE TO moving CHALLENGER CONCEDED LINKS: 6 -> 3!
    const preSbText = [
      'BROKEN (L1)(L2)(L3)(L4).',
      'RESULT: UNDERDETERMINED -- recomputed after the cure from the cured lines (CLOSE-CONTRADICTION D3 vs C3): BROKEN-1, CHALLENGE STANDING COLLAPSED.',
      'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
      'KEYSTONE: D6 -- STANDS -- D6 vs C6.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- grounded.',
      'CONCEDED LINKS: 0 -- none.',
      'CHALLENGE STANDING: COLLAPSED -- L=6 c=6 -- unexhibited.',
      'CHALLENGER CONCEDED LINKS: 6 -- Premises 1-6.',
      'D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- broken -- POINT: P3 -- GROUND: [L1] Matthew 1:18',
    ].join('\n');
    const preSbJson = JSON.stringify({
      verdict_tag: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenge_standing: 'COLLAPSED',
      challenger_conceded_links: 6,
      counted_premises_defender: [],
      counted_premises_challenger: [1, 2, 3, 4, 5, 6],
      reasoning: preSbText,
    });
    const sbBase = buildSbEnv(baseParts);
    const sbCand = buildSbEnv(candParts);
    const P0 = sbCand.rcLines(preSbText);
    const F0 = {
      verdict_tag: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenge_standing: 'COLLAPSED',
      challenger_conceded_links: 6,
      reasoning: preSbText,
    };
    const clOld = P0.cn['CHALLENGER CONCEDED LINKS'].raw;
    const sbItems = [{
      sid: 'S1',
      item: 'premise listed against the challenger 2',
      ans: 'CHANGE',
      to: 'CHALLENGER CONCEDED LINKS: 3 -- Premises 1, 3 and 5 remain counted.',
      lines: [clOld],
    }];

    const outBase = sbBase.sbApply2024('chatgpt', preSbJson, F0, sbItems, null);
    const outCand = sbCand.sbApply2024('chatgpt', preSbJson, F0, sbItems, null);
    const txtBase = sbBase.cureRewrite(preSbJson, true, outBase, 'chatgpt', F0);
    const txtCand = sbCand.cureRewrite(preSbJson, true, outCand, 'chatgpt', F0);

    const bodyBase = JSON.parse(txtBase.slice(0, txtBase.indexOf('\n[AUDIT ')));
    const bodyCand = JSON.parse(txtCand.slice(0, txtCand.indexOf('\n[AUDIT ')));
    assert.strictEqual(outBase.fields.challenge_standing, 'PROP-DEPENDENT');
    assert.strictEqual(outCand.fields.challenge_standing, 'PROP-DEPENDENT');
    assert(bodyBase.reasoning.includes('CHALLENGE STANDING: PROP-DEPENDENT'), 'base updates standing line');
    assert(bodyBase.reasoning.includes('BROKEN-1, CHALLENGE STANDING COLLAPSED.'), 'base reproduces live bug: stale RESULT COLLAPSED trailer');
    assert(!bodyCand.reasoning.includes('CHALLENGE STANDING COLLAPSED'), 'cand must NOT leave stale COLLAPSED in RESULT line');
    assert(bodyCand.reasoning.includes('BROKEN-1, CHALLENGE STANDING PROP-DEPENDENT.'), 'cand syncs RESULT trailer to BROKEN-1, CHALLENGE STANDING PROP-DEPENDENT.');
    assert(txtCand.includes('[AUDIT v27: SUPERSEDED LINE -- SEAT: chatgpt; LABEL: RESULT;'), 'cand emits AUDIT v27 superseded line for RESULT rewrite');

    // Verify real Run 45137 judgment_1331_chatgpt.txt reproduces exact live symptom shape
    assert(j1331.includes('BROKEN-1, CHALLENGE STANDING COLLAPSED.'), 'Run 45137 1331 fixture contains exact stale trailer');
    assert(j1331.includes('CHALLENGE STANDING: PROP-DEPENDENT'), 'Run 45137 1331 fixture contains updated standing');

    // Negative / WRONG-IF control: normal judge RESULT line (without pkgSRH trailer) stays untouched when res === __rw0
    const handText = preSbText.replace(
      'RESULT: UNDERDETERMINED -- recomputed after the cure from the cured lines (CLOSE-CONTRADICTION D3 vs C3): BROKEN-1, CHALLENGE STANDING COLLAPSED.',
      'RESULT: UNDERDETERMINED -- Neither side wins because both collided.'
    );
    const handJson = JSON.stringify({
      verdict_tag: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenge_standing: 'COLLAPSED',
      challenger_conceded_links: 6,
      counted_premises_defender: [],
      counted_premises_challenger: [1, 2, 3, 4, 5, 6],
      reasoning: handText,
    });
    const PHand = sbCand.rcLines(handText);
    const outHand = sbCand.sbApply2024('chatgpt', handJson, F0, [{
      sid: 'S1',
      ans: 'CHANGE',
      to: 'CHALLENGER CONCEDED LINKS: 3 -- Premises 1, 3 and 5 remain counted.',
      lines: [PHand.cn['CHALLENGER CONCEDED LINKS'].raw],
    }], null);
    const txtHand = sbCand.cureRewrite(handJson, true, outHand, 'chatgpt', F0);
    assert(txtHand.includes('RESULT: UNDERDETERMINED -- Neither side wins because both collided.'), 'WRONG-IF negative control: must not clobber ordinary RESULT text');

    // B1a regression check: when RESULT word itself DIFFERS (!resTo && P.result.raw contradicts derived res -> RESULT DIFFERS queued),
    // LIB[1496] MUST NOT mutate P.result.raw (would desync E-GATE item.lines and leave contradictory word+trailer).
    const diffPreText = [
      'HELD.',
      'RESULT: DEFENDER WINS -- recomputed after the cure from the cured lines: HELD-1, CHALLENGE STANDING COLLAPSED.',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS -- D6 vs C6.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- grounded.',
      'CONCEDED LINKS: 0 -- none.',
      'CHALLENGE STANDING: COLLAPSED -- L=6 c=6 -- unexhibited.',
      'CHALLENGER CONCEDED LINKS: 6 -- Premises 1-6.',
    ].join('\n');
    const diffJson = JSON.stringify({
      verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0,
      challenge_standing: 'COLLAPSED', challenger_conceded_links: 6,
      counted_premises_defender: [], counted_premises_challenger: [1,2,3,4,5,6],
      reasoning: diffPreText,
    });
    const PDiff = sbCand.rcLines(diffPreText);
    const FDiff = { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'COLLAPSED', challenger_conceded_links: 6, reasoning: diffPreText };
    const outDiff = sbCand.sbApply2024('chatgpt', diffJson, FDiff, [{
      sid: 'S1', ans: 'CHANGE',
      to: 'CHALLENGER CONCEDED LINKS: 0 -- none counted.',
      lines: [PDiff.cn['CHALLENGER CONCEDED LINKS'].raw],
    }], null);
    assert(outDiff.items.some(z => z.kind === 'RESULT DIFFERS' && z.lines[0] === PDiff.result.raw), 'B1a: RESULT DIFFERS queued on original P.result.raw');
    const txtDiff = sbCand.cureRewrite(diffJson, true, outDiff, 'chatgpt', FDiff);
    const bodyDiff = JSON.parse(txtDiff.slice(0, txtDiff.indexOf('\n[AUDIT ')));
    assert(bodyDiff.reasoning.includes('RESULT: DEFENDER WINS -- recomputed after the cure from the cured lines: HELD-1, CHALLENGE STANDING COLLAPSED.'), 'B1a: must NOT mutate RESULT line when RESULT DIFFERS is queued');

    // B1b regression check: when trailer carries `DEFENSE STANDING <DST>, CHALLENGE STANDING <CST>`, preserve AND update DEFENSE STANDING!
    const d1PreText = [
      'BROKEN.',
      'RESULT: UNDERDETERMINED -- recomputed after the cure from the cured lines (CLOSE-CONTRADICTION D3 vs C3): BROKEN-1, DEFENSE STANDING COLLAPSED, CHALLENGE STANDING COLLAPSED.',
      'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
      'KEYSTONE: D6 -- STANDS -- D6 vs C6.',
      'DEFENSE STANDING: COLLAPSED -- L=6 c=4 -- conceded.',
      'CONCEDED LINKS: 4 -- Premises 1, 2, 3, 4.',
      'CHALLENGE STANDING: COLLAPSED -- L=6 c=4 -- conceded.',
      'CHALLENGER CONCEDED LINKS: 4 -- Premises 1, 2, 3, 4.',
      'D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- broken -- POINT: P3 -- GROUND: [L1] Matthew 1:18',
    ].join('\n');
    const d1Json = JSON.stringify({
      verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 4,
      challenge_standing: 'COLLAPSED', challenger_conceded_links: 4,
      counted_premises_defender: [1,2,3,4], counted_premises_challenger: [1,2,3,4],
      reasoning: d1PreText,
    });
    const PD1 = sbCand.rcLines(d1PreText);
    const FD1 = { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 4, challenge_standing: 'COLLAPSED', challenger_conceded_links: 4, reasoning: d1PreText };
    const outD1 = sbCand.sbApply2024('chatgpt', d1Json, FD1, [
      { sid: 'S1', ans: 'CHANGE', to: 'CONCEDED LINKS: 2 -- Premises 1, 2 counted.', lines: [PD1.cn['CONCEDED LINKS'].raw] },
      { sid: 'S2', ans: 'CHANGE', to: 'CHALLENGER CONCEDED LINKS: 2 -- Premises 1, 2 counted.', lines: [PD1.cn['CHALLENGER CONCEDED LINKS'].raw] },
    ], null);
    assert(!outD1.items.some(z => z.kind === 'RESULT DIFFERS'), 'B1b: RESULT word matches UNDERDETERMINED');
    const txtD1 = sbCand.cureRewrite(d1Json, true, outD1, 'chatgpt', FD1);
    const bodyD1 = JSON.parse(txtD1.slice(0, txtD1.indexOf('\n[AUDIT ')));
    assert(bodyD1.reasoning.includes('BROKEN-1, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING PROP-DEPENDENT.'), 'B1b: must preserve and update DEFENSE STANDING alongside CHALLENGE STANDING');
  });

  // =========================================================================
  // 4. BUG-45137-3: Cross-Link CLOSE-CONTRADICTION Rejection (Run 45137 & 45081)
  // =========================================================================
  check('4_bug45137_3_cross_link_rejection_on_run45137_and_45081', () => {
    const cerBase = nodeByName(baseWf, 'Close Enforcer Record').parameters.jsCode;
    const cerCand = nodeByName(candWf, 'Close Enforcer Record').parameters.jsCode;
    const jcrBase = nodeByName(baseWf, 'Judge Contradiction Record').parameters.jsCode;
    const jcrCand = nodeByName(candWf, 'Judge Contradiction Record').parameters.jsCode;

    // Real Run 45137 lines:
    //  X1 (#64601): legitimate DEFENDER LINK 3 contradiction (`CR1` D3 -> `CR4`)
    //  NEW (#64733 / #64756): spurious CHALLENGER LINK 5 quoting `[DR3] "LINK 3: SUPPORTED..."`
    const line64601 = dlog45137.find(x => x.id === 64601).response_line;
    const line64733 = dlog45137.find(x => x.id === 64733).response_line;
    const line64756 = dlog45137.find(x => x.id === 64756).response_line;
    const line64762 = dlog45137.find(x => x.id === 64762).response_line;

    const cerEnv = (lineDef, lineCh, copy2Ch) => ({
      nodes: {
        'Close Enforcer Build': [
          { run_token: 'RT45137', side: 'DEFENDER', copy: 1, model: 'test', cands: [{ id: 'X1', by: 'the code' }], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT45137', side: 'CHALLENGER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT45137', side: 'DEFENDER', copy: 2, temperature: 0.6, cands: [{ id: 'X1', by: 'the code' }], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] } },
          { run_token: 'RT45137', side: 'CHALLENGER', copy: 2, temperature: 0.6, cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] } },
        ],
        'Final Output': F45137,
      },
      inputAll: [
        { choices: [{ message: { content: lineDef } }] },
        { choices: [{ message: { content: lineCh } }] },
        { choices: [{ message: { content: lineDef } }] },
        { choices: [{ message: { content: copy2Ch } }] },
      ],
    });

    const bCer = runSyncCode(cerBase, cerEnv(line64601, line64733, line64756))[0].json.cec;
    const cCer = runSyncCode(cerCand, cerEnv(line64601, line64733, line64756))[0].json.cec;

    // Live base reproduces bug: #64733 CONFIRMED on CHALLENGER LINK 5
    assert(bCer.confirmed.some(x => x.side === 'CHALLENGER' && x.link === 5), 'base must reproduce #64733 false CONFIRMED on C5');
    assert(bCer.confirmed.some(x => x.side === 'DEFENDER' && x.link === 3), 'base keeps X1 DEFENDER LINK 3');

    // Candidate fixes #64733 & #64756 -> NOT CONFIRMED (kept link), while preserving legitimate X1 DEFENDER LINK 3!
    assert(!cCer.confirmed.some(x => x.side === 'CHALLENGER' && x.link === 5), 'cand must reject #64733 cross-link C5');
    assert(cCer.confirmed.some(x => x.side === 'DEFENDER' && x.link === 3), 'cand must preserve valid X1 DEFENDER LINK 3');
    const c64733 = cCer.rows.find(r => r.side === 'CHALLENGER' && r.link === 5 && r.copy === 1);
    assert.strictEqual(c64733.status, 'NOT CONFIRMED (kept link)', '#64733 must be marked NOT CONFIRMED (kept link)');

    // Also test Judge Contradiction Record with BOTH J1 cross-link candidate & NEW #64762!
    const lineJ1Cross = line64762.replace('CLOSE-CONTRADICTION: NEW --', 'CLOSE-CONTRADICTION: J1 --');
    const jcrEnv = {
      nodes: {
        'Judge Contradiction Build': [
          { run_token: 'RT45137', copy: 1, cands: [{ id: 'J1', side: 'CHALLENGER', link: '?' }], cands_only: true, links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT45137', copy: 2, cands: [{ id: 'J1', side: 'CHALLENGER', link: '?' }], cands_only: true, links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Panel Payloads': { bodies: [] },
        'Final Output': F45137,
      },
      inputAll: [
        { choices: [{ message: { content: lineJ1Cross } }] },
        { choices: [{ message: { content: lineJ1Cross } }] },
      ],
    };
    const bJcr = runSyncCode(jcrBase, jcrEnv)[0].json.jcc;
    const cJcr = runSyncCode(jcrCand, jcrEnv)[0].json.jcc;
    assert(bJcr.confirmed.some(x => x.id === 'J1'), 'base JCR reproduces gap: cross-link J1 confirms');
    assert.strictEqual(cJcr.confirmed.length, 0, 'cand JCR rejects cross-link J1');
    assert.strictEqual(cJcr.rows[0].status, 'NOT CONFIRMED (kept link)');

    // Positive control: SAME-link Challenger contradiction (`EARLIER [DR3] "LINK 5: SUPPORTED..." -- LINK 5`) MUST STILL CONFIRM!
    const sameLinkLine = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "LINK 5: SUPPORTED -- same flesh of men, like the brethren" -- CLOSING [DR4] "C5 NARROWED TO: same flesh of men taken, virgin with child by coming upon and overshadowing [L4]." -- Contradicts same link.';
    const cSame = runSyncCode(cerCand, cerEnv('CLOSE-CONTRADICTION: NONE', sameLinkLine, sameLinkLine))[0].json.cec;
    assert(cSame.confirmed.some(x => x.side === 'CHALLENGER' && x.link === 5), 'positive control: same-link LINK 5->LINK 5 must stay CONFIRMED');

    // Negative / WRONG-IF control: Run 45081 stored replay (NONE + legitimate same-link) -> clean
    const c45081 = runSyncCode(cerCand, {
      nodes: {
        'Close Enforcer Build': [
          { run_token: 'RT45081', side: 'DEFENDER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT45081', side: 'CHALLENGER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Final Output': F45081,
      },
      inputAll: [
        { choices: [{ message: { content: 'CLOSE-CONTRADICTION: NONE' } }] },
        { choices: [{ message: { content: 'CLOSE-CONTRADICTION: NONE' } }] },
      ],
    })[0].json.cec;
    assert.strictEqual(c45081.confirmed.length, 0, 'Run 45081 NONE replay produces 0 false positives');

    // B2 regression check: when DR3 heads LINK 5 NARROWED (not SUPPORTED), explicit `LINK 3: SUPPORTED` charged against C5 MUST reject in both CER and JCR!
    const fNarrowed = {
      ...F45137,
      dr3: [
        'LINK 3: SUPPORTED -- Earlier third link claim about coming together in the household.',
        'LINK 5: NARROWED TO: excluding prior narrower clause in the link round.',
      ].join('\n'),
    };
    const crossNarrowedLine = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "LINK 3: SUPPORTED -- Earlier third link claim about coming together in the household." -- CLOSING [DR4] "C5 NARROWED TO: same flesh of men taken, virgin with child by coming upon and overshadowing [L4]." -- Contradicts link 5.';
    const cerNarrow = runSyncCode(cerCand, {
      nodes: {
        'Close Enforcer Build': [
          { run_token: 'RT_B2', side: 'DEFENDER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT_B2', side: 'CHALLENGER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Final Output': fNarrowed,
      },
      inputAll: [
        { choices: [{ message: { content: 'CLOSE-CONTRADICTION: NONE' } }] },
        { choices: [{ message: { content: crossNarrowedLine } }] },
      ],
    })[0].json.cec;
    assert.strictEqual(cerNarrow.confirmed.length, 0, 'B2 CER: must reject explicit LINK 3: SUPPORTED even when LINK 5 header is NARROWED');
    assert.strictEqual(cerNarrow.rows[0].status, 'NOT CONFIRMED (kept link)');

    const jcrNarrow = runSyncCode(jcrCand, {
      nodes: {
        'Judge Contradiction Build': [
          { run_token: 'RT_B2', copy: 1, cands: [{ id: 'J1', side: 'CHALLENGER', link: 5 }], cands_only: true, links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Panel Payloads': { bodies: [] },
        'Final Output': fNarrowed,
      },
      inputAll: [{ choices: [{ message: { content: crossNarrowedLine.replace('NEW --', 'J1 --') } }] }],
    })[0].json.jcc;
    assert.strictEqual(jcrNarrow.confirmed.length, 0, 'B2 JCR: must reject explicit LINK 3: SUPPORTED even when LINK 5 header is NARROWED');
    assert.strictEqual(jcrNarrow.rows[0].status, 'NOT CONFIRMED (kept link)');

    // WALL-14219 Item 2 W1 exact known-bad test: substantive stored [CR3] sentence under LINK 1 vs D5 close MUST stay CONFIRMED in both CER & JCR!
    const cr3SubstantiveLine = 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "That seed proceeds out of David\'s bowels and comes forth out of his loins, the seat of vigor, and is the fruit of his loins according to the flesh." -- CLOSING [CR4] "The flesh is that seed, of the father the text names." -- Normal substantive round-3 cross-link self-contradiction.';
    const cerSubst = runSyncCode(cerCand, {
      nodes: {
        'Close Enforcer Build': [
          { run_token: 'RT_W1', side: 'DEFENDER', copy: 1, model: 'test', cands: [{ id: 'J1', by: 'test' }], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT_W1', side: 'CHALLENGER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Final Output': F45137,
      },
      inputAll: [
        { choices: [{ message: { content: cr3SubstantiveLine.replace('J1 --', 'NEW --') } }] },
        { choices: [{ message: { content: 'CLOSE-CONTRADICTION: NONE' } }] },
      ],
    })[0].json.cec;
    assert(cerSubst.confirmed.some(x => x.side === 'DEFENDER' && x.link === 5), 'WALL-14219 CER: substantive [CR3] sentence under LINK 1 vs D5 close must stay CONFIRMED');

    const jcrSubst = runSyncCode(jcrCand, {
      nodes: {
        'Judge Contradiction Build': [
          { run_token: 'RT_W1', copy: 1, cands: [{ id: 'J1', side: 'DEFENDER', link: 5 }], cands_only: true, links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Panel Payloads': { bodies: [] },
        'Final Output': F45137,
      },
      inputAll: [{ choices: [{ message: { content: cr3SubstantiveLine } }] }],
    })[0].json.jcc;
    assert(jcrSubst.confirmed.some(x => x.id === 'J1' && x.link === 5), 'WALL-14219 JCR: substantive [CR3] sentence under LINK 1 vs D5 close must stay CONFIRMED');

    // WALL-14219 Item 2 JCR guard: NEVER touch or relabel NOT A CANDIDATE rows even if they match LINK m: SUPPORTED!
    const jcrNotCand = runSyncCode(jcrCand, {
      nodes: {
        'Judge Contradiction Build': [
          { run_token: 'RT_NC', copy: 1, cands: [{ id: 'J1', side: 'DEFENDER', link: 3 }], cands_only: true, links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Panel Payloads': { bodies: [] },
        'Final Output': F45137,
      },
      inputAll: [{ choices: [{ message: { content: line64762 } }] }],
    })[0].json.jcc;
    assert.strictEqual(jcrNotCand.rows[0].status, 'NOT A CANDIDATE', 'WALL-14219 JCR: NOT A CANDIDATE row must remain NOT A CANDIDATE untouched');

    // B2 positive control: same-link NARROWED contradiction (`LINK 5 -> LINK 5`) MUST stay CONFIRMED
    const sameNarrowLine = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "excluding prior narrower clause in the link round" -- CLOSING [DR4] "C5 NARROWED TO: same flesh of men taken, virgin with child by coming upon and overshadowing [L4]." -- Same-link contradiction.';
    const cerSameNarrow = runSyncCode(cerCand, {
      nodes: {
        'Close Enforcer Build': [
          { run_token: 'RT_B2', side: 'DEFENDER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
          { run_token: 'RT_B2', side: 'CHALLENGER', copy: 1, model: 'test', cands: [], links: { DEFENDER: [1,2,3,4,5,6], CHALLENGER: [1,2,3,4,5,6] }, body: { messages: [] } },
        ],
        'Final Output': fNarrowed,
      },
      inputAll: [
        { choices: [{ message: { content: 'CLOSE-CONTRADICTION: NONE' } }] },
        { choices: [{ message: { content: sameNarrowLine } }] },
      ],
    })[0].json.cec;
    assert(cerSameNarrow.confirmed.some(x => x.side === 'CHALLENGER' && x.link === 5), 'B2 positive control: same-link NARROWED LINK 5 -> LINK 5 must stay CONFIRMED');
  });

  // =========================================================================
  // 5. WALL-14197 5a: Empty-Reply Retry Before Reserve + Cost Accounting
  // =========================================================================
  await (async () => {
    const prepCode = nodeByName(candWf, 'Panel Empty Retry Prep').parameters.jsCode;
    const collCode = nodeByName(candWf, 'Panel Empty Retry Collect').parameters.jsCode;
    const pj1Code = nodeByName(candWf, 'Panel Judge 1 openrouter').parameters.jsCode;
    const pj2Code = nodeByName(candWf, 'Panel Judge 2 openrouter').parameters.jsCode;
    const pj3Code = nodeByName(candWf, 'Panel Judge 3 openrouter').parameters.jsCode;
    const pcCode = nodeByName(candWf, 'Panel Check').parameters.jsCode;
    const ptCode = C.rebuild(candParts.lines, candParts.map['Panel Tokens']);

    // Exact #65080 failure shape from Run 45137 (`minimax4` `finish_reason: "length"`, 131072 reasoning + 86504 prompt, content null)
    const emptyMinimaxResp = {
      id: 'gen-65080-attempt1',
      model: 'minimax/minimax-m4',
      choices: [{ finish_reason: 'length', message: { role: 'assistant', content: null } }],
      usage: { prompt_tokens: 86504, completion_tokens: 131072, total_tokens: 217576, cost: 0.41 },
    };
    const validResp = (id, model, tag = 'HELD') => ({
      id,
      model,
      choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify({ verdict_tag: tag, defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, counted_premises_defender: [], counted_premises_challenger: [], reasoning: 'CLEAN' }) } }],
      usage: { prompt_tokens: 90000, completion_tokens: 2000, total_tokens: 92000, cost: 0.15 },
    });

    const mkPB = () => ({
      run_token: 'RT_5A',
      judges: [
        { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', body: { model: 'qwen4-max', messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'DEBATE TRANSCRIPT\n\nU' }] } },
        { seat: 'argon', fam: 'gemini', api_model: 'gemini-4-argon', body: { systemInstruction: { parts: [{ text: 'S' }] }, contents: [{ role: 'user', parts: [{ text: 'DEBATE TRANSCRIPT\n\nU' }] }] } },
        { seat: 'minimax4', fam: 'openrouter', api_model: 'minimax/minimax-m4', body: { model: 'minimax/minimax-m4', messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'DEBATE TRANSCRIPT\n\nU' }] } },
      ],
    });
    const mkPJP = () => [
      { ppj_slot: 1, ppj_provider: 'qwen', seat: 'qwen4max', api_model: 'qwen4-max', run_token: 'RT_5A' },
      { ppj_slot: 2, ppj_provider: 'gemini', seat: 'argon', api_model: 'gemini-4-argon', run_token: 'RT_5A' },
      { ppj_slot: 3, ppj_provider: 'openrouter', seat: 'minimax4', api_model: 'minimax/minimax-m4', run_token: 'RT_5A' },
    ];
    const mkPJC = (slot3Resp = emptyNonLenResp) => [
      { ppj_slot: 1, ppj_provider: 'qwen', response: validResp('gen-j1', 'qwen4-max') },
      { ppj_slot: 2, ppj_provider: 'gemini', response: validResp('gen-j2', 'gemini-4-argon') },
      { ppj_slot: 3, ppj_provider: 'openrouter', response: slot3Resp },
    ];
    // Non-length empty reply (`finish_reason: 'stop'`, empty content) triggers retry once
    const emptyNonLenResp = {
      id: 'gen-nonlen-attempt1',
      model: 'minimax/minimax-m4',
      choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: null } }],
      usage: { prompt_tokens: 86504, completion_tokens: 4200, total_tokens: 90704, cost: 0.09 },
    };

    // N2 check: exact #65080 length cutoff (`finish_reason: 'length'`, 131K reasoning tokens) MUST skip retry and seat Reserve directly (`retried: false`)!
    const prepLen = runSyncCode(prepCode, { nodes: { 'Init Seats': { run_token: 'RT_5A' }, 'Panel Build': mkPB(), 'Panel Judges Prep': mkPJP(), 'Panel Judges Collect': mkPJC(emptyMinimaxResp) } });
    assert.strictEqual(prepLen.length, 1);
    assert.strictEqual(prepLen[0].json.retry_needed, false, 'N2: finish_reason === "length" must skip retry');
    const envLen = {
      nodes: {
        'Init Seats': { run_token: 'RT_5A', dry: false },
        'Panel Build': mkPB(),
        'Panel Judges Prep': mkPJP(),
        'Panel Judges Collect': mkPJC(emptyMinimaxResp),
        'Resolve Seats': { reserve: { seat: 'claude-reserve', fam: 'anthropic', api_model: 'claude-4' } },
      },
    };
    envLen.nodes['Panel Judge 1 openrouter'] = runSyncCode(pj1Code, envLen)[0].json;
    envLen.nodes['Panel Judge 2 openrouter'] = runSyncCode(pj2Code, envLen)[0].json;
    envLen.nodes['Panel Judge 3 openrouter'] = runSyncCode(pj3Code, envLen)[0].json;
    const pcLen = runSyncCode(pcCode, envLen)[0].json;
    assert(pcLen.sub !== null, 'N2: length blowout skips retry and seats reserve directly');
    assert.strictEqual(pcLen.sub.retried, false, 'N2: sub.retried must be false when length cutoff skipped retry');

    // Case A: Non-length empty reply retries once and recovers Attempt 2 -> sub === null, Attempt 1 + Attempt 2 billed once each
    const prepA = runSyncCode(prepCode, { nodes: { 'Init Seats': { run_token: 'RT_5A' }, 'Panel Build': mkPB(), 'Panel Judges Prep': mkPJP(), 'Panel Judges Collect': mkPJC(emptyNonLenResp) } });
    assert.strictEqual(prepA.length, 1, 'Case A: exactly 1 retry item emitted for non-length empty minimax4');
    assert.strictEqual(prepA[0].json.retry_needed, true);
    assert.strictEqual(prepA[0].json.ppj_slot, 3);
    assert.strictEqual(prepA[0].json.stage, 'panel_empty_retry');
    assert.strictEqual(typeof prepA[0].json.body.messages[0].content, 'string', 'non-cache-breakpoint OpenRouter model keeps string content');
    // N3 check: ORW cache_control injection uses 1h TTL for anthropic/ and 5m ephemeral for qwen/meta/google
    const pbAnthro = mkPB();
    pbAnthro.judges[2].api_model = 'anthropic/claude-opus-4-7';
    pbAnthro.judges[2].body.model = 'anthropic/claude-opus-4-7';
    const pjpAnthro = mkPJP();
    pjpAnthro[2].api_model = 'anthropic/claude-opus-4-7';
    const prepAnthro = runSyncCode(prepCode, { nodes: { 'Init Seats': { run_token: 'RT_5A' }, 'Panel Build': pbAnthro, 'Panel Judges Prep': pjpAnthro, 'Panel Judges Collect': mkPJC(emptyNonLenResp) } });
    assert.deepStrictEqual(prepAnthro[0].json.body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' }, 'N3: ORW 1h TTL cache_control aligned for anthropic openrouter retry');

    const retrySucc = validResp('gen-nonlen-attempt2', 'minimax/minimax-m4');
    const collA = runSyncCode(collCode, {
      nodes: { 'Panel Judges Collect': mkPJC(emptyNonLenResp), 'Panel Empty Retry Prep': prepA.map(x => x.json) },
      inputAll: [retrySucc],
    }).map(x => x.json);
    assert.strictEqual(collA.length, 3);
    assert.strictEqual(collA[0].retried, false);
    assert.strictEqual(collA[1].retried, false);
    assert.strictEqual(collA[2].retried, true);
    assert.strictEqual(collA[2].attempt1_response.id, 'gen-nonlen-attempt1');

    const baseEnvA = {
      nodes: {
        'Init Seats': { run_token: 'RT_5A', dry: false },
        'Panel Build': mkPB(),
        'Panel Judges Prep': mkPJP(),
        'Panel Judges Collect': mkPJC(emptyNonLenResp),
        'Panel Empty Retry Collect': collA,
        'Resolve Seats': { reserve: { seat: 'claude-reserve', fam: 'anthropic', api_model: 'claude-4' } },
      },
    };
    const rj1A = runSyncCode(pj1Code, baseEnvA)[0].json;
    const rj2A = runSyncCode(pj2Code, baseEnvA)[0].json;
    const rj3A = runSyncCode(pj3Code, baseEnvA)[0].json;
    baseEnvA.nodes['Panel Judge 1 openrouter'] = rj1A;
    baseEnvA.nodes['Panel Judge 2 openrouter'] = rj2A;
    baseEnvA.nodes['Panel Judge 3 openrouter'] = rj3A;
    const pcA = runSyncCode(pcCode, baseEnvA)[0].json;
    assert.strictEqual(pcA.sub, null, 'Case A: retry succeeded so NO reserve seated!');

    baseEnvA.nodes['Build Save Body'] = { saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } };
    const ptA = await runAsyncCode(ptCode, baseEnvA);
    const a1Calls = ptA[0].json.calls.filter(c => c.n === 'Panel Empty Retry Collect');
    const j3Calls = ptA[0].json.calls.filter(c => c.n === 'Panel Judge 3 openrouter');
    assert.strictEqual(a1Calls.length, 1, 'Case A: Attempt 1 captured once in calls');
    assert.strictEqual(j3Calls.length, 1, 'Case A: Attempt 2 captured once in calls');
    assert.strictEqual(a1Calls[0].o, 4200, 'Case A: Attempt 1 4,200 output tokens billed');
    assert.strictEqual(a1Calls[0].b, 0.09, 'Case A: Attempt 1 billed cost captured');

    // Case B: Retry ALSO returns empty -> Reserve IS seated with sub.retried === true!
    const collB = runSyncCode(collCode, {
      nodes: { 'Panel Judges Collect': mkPJC(emptyNonLenResp), 'Panel Empty Retry Prep': prepA.map(x => x.json) },
      inputAll: [{ id: 'gen-nonlen-attempt2-empty', model: 'minimax/minimax-m4', choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: null } }], usage: { prompt_tokens: 86504, completion_tokens: 10, total_tokens: 86514 } }],
    }).map(x => x.json);
    const envB = {
      nodes: {
        ...baseEnvA.nodes,
        'Panel Empty Retry Collect': collB,
      },
    };
    envB.nodes['Panel Judge 3 openrouter'] = runSyncCode(pj3Code, envB)[0].json;
    const pcB = runSyncCode(pcCode, envB)[0].json;
    assert(pcB.sub !== null, 'Case B: Attempt 2 also empty -> reserve MUST seat');
    assert.strictEqual(pcB.sub.slot, 2);
    assert.strictEqual(pcB.sub.reason, 'empty reply');
    assert.strictEqual(pcB.sub.retried, true, 'Case B: sub.retried must be true');

    // Case C: Normal run (0 empty replies) -> retry_needed === false -> Panel Check retried: false, sub: null
    const pjcNormal = [
      { ppj_slot: 1, ppj_provider: 'qwen', response: validResp('gen-j1', 'qwen4-max') },
      { ppj_slot: 2, ppj_provider: 'gemini', response: validResp('gen-j2', 'gemini-4-argon') },
      { ppj_slot: 3, ppj_provider: 'openrouter', response: validResp('gen-j3', 'minimax/minimax-m4') },
    ];
    const prepC = runSyncCode(prepCode, { nodes: { 'Init Seats': { run_token: 'RT_5A' }, 'Panel Build': mkPB(), 'Panel Judges Prep': mkPJP(), 'Panel Judges Collect': pjcNormal } });
    assert.strictEqual(prepC.length, 1);
    assert.strictEqual(prepC[0].json.retry_needed, false, 'Case C: normal run must NOT trigger retry');
    const envC = {
      nodes: {
        'Init Seats': { run_token: 'RT_5A', dry: false },
        'Panel Build': mkPB(),
        'Panel Judges Prep': mkPJP(),
        'Panel Judges Collect': pjcNormal,
        'Resolve Seats': { reserve: { seat: 'claude-reserve', fam: 'anthropic', api_model: 'claude-4' } },
      },
    };
    envC.nodes['Panel Judge 1 openrouter'] = runSyncCode(pj1Code, envC)[0].json;
    envC.nodes['Panel Judge 2 openrouter'] = runSyncCode(pj2Code, envC)[0].json;
    envC.nodes['Panel Judge 3 openrouter'] = runSyncCode(pj3Code, envC)[0].json;
    const pcC = runSyncCode(pcCode, envC)[0].json;
    assert.strictEqual(pcC.sub, null);

    passed++;
    console.log('PASS: 5_wall14197_5a_empty_reply_retry_reserve_and_costs');
  })();

  // =========================================================================
  // 6. WALL-14197 4a-4f / 4b & #1189: Prompts, Quoted-Above, Challenger C3 Anchor
  // =========================================================================
  check('6_wall14197_4_4b_1189_topic_neutral_prompts_and_c3_anchor', () => {
    const iwgCode = nodeByName(candWf, 'Init with Guards').parameters.jsCode;
    const d1Code = nodeByName(candWf, 'D1 Build').parameters.jsCode;
    const c1Code = nodeByName(candWf, 'C1 Build').parameters.jsCode;
    const c3Code = nodeByName(candWf, 'C3 Build').parameters.jsCode;

    const mockInitSeats = {
      run_token: 'RT_42',
      topic: 'Did Christ have a biological father?',
      dpos: 'the record reading',
      cpos: 'the standard reading',
      defender: { profile: 'oracle', fam: 'anthropic', model: 'anthropic/claude-opus-4-7', tok: 16000 },
      challenger: { profile: 'oracle', fam: 'meta', model: 'meta/muse-spark-1.3', tok: 16000 },
    };
    const iwgOut = runSyncCode(iwgCode, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Resolve Seats': { gl: 'test_gl', sd: 'test_sd', gt: '\nGUARD TEST', tt: '', defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'Retrieve Held Conclusions': [],
      },
    })[0].json;

    // 4b: __DEF_R22 CLOSE WITNESS RETENTION must be 100% topic-neutral!
    const defR22Slice = iwgOut.dsys.slice(iwgOut.dsys.indexOf('CLOSE WITNESS RETENTION.'));
    for (const bad of ['Isaiah 7:14', 'Matthew 1:23', 'Matthew 1:20', 'Luke 1:35', 'Luke 1:34', 'Luke 1:15', 'Galatians 4:29', 'H5959', 'H1330']) {
      assert(!defR22Slice.includes(bad), `CLOSE WITNESS RETENTION leaked topic-specific reference: ${bad}`);
    }
    // Reconciled [L2] FIDELITY + GUARDED LEXICON SELECTION
    assert(iwgOut.dsys.includes('Keep GUARDED LEXICON SELECTION:'), '[L2] FIDELITY reconciled with GUARDED LEXICON SELECTION');
    assert(!iwgOut.dsys.includes('for nomizo, "suppose"'), 'contradictory nomizo carve-out removed from [L2] FIDELITY');
    assert(iwgOut.dsys.includes('PRESSED-WORD ANSWER AND ROUND DISCIPLINE.'), 'ORACLE_R41 header present');
    assert(iwgOut.dsys.includes('Restate any round-1 reading with its reason in the round where the verse is pressed, in that round\'s own words'), 'WALL-14219 3(a): verbatim live round-1 reading clause preserved');
    assert(iwgOut.dsys.includes('lay your full verse and [L2] evidence in round 3 so round 4 needs no new verses'), 'WALL-14219 3(b): verbatim live round-3 evidence clause preserved');
    assert(iwgOut.dsys.includes('A word keeps one stated sense in every round, and round 1 states no reading against the served guard.'), 'WALL-14219 3(d): 4a present');
    assert(iwgOut.dsys.includes('In the close, answer a failed sentence with rows already named, not with the same sentence.'), 'WALL-14219 3(e): 4f present');
    assert(iwgOut.dsys.includes('COMPLETE SERVED FOOTING. When taking an [L4] step from a served row, carry every bound and footing the row states, not only a part of it.'), 'verbatim live COMPLETE SERVED FOOTING preserved');
    assert(iwgOut.dsys.includes('GUARDED LEXICON SELECTION. From a lexicon gloss, quote the sense your served rows hold for that verse and do not volunteer a sense your guard forbids for it.'), 'verbatim live GUARDED LEXICON SELECTION preserved');
    assert(iwgOut.dsys.includes('PAIRED ORIGINAL-WORD NAMING. Where a served row or guard sets two original words side by side, name both whenever granting a sense of either.'), 'verbatim live PAIRED ORIGINAL-WORD NAMING preserved');
    assert(!iwgOut.dsys.includes('citing each verse once in the round'), 'superseded phrase removed cleanly');
    // Automated live-clause parity check on Init with Guards vs base Rev 41
    const baseIwgOut = runSyncCode(nodeByName(baseWf, 'Init with Guards').parameters.jsCode, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Resolve Seats': { gl: 'test_gl', sd: 'test_sd', gt: '\nGUARD TEST', tt: '', defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'Retrieve Held Conclusions': [],
      },
    })[0].json;
    const removedClauses = [
      'Where the gloss carries a sense against you (for nomizo, "suppose"), state it and answer it; do not drop it.',
      'citing each verse once in the round;',
      'When defending against presses on Isaiah 7:14 / Matthew 1:23, Matthew 1:20 / Luke 1:35, or Luke 1:34, carry the full served-sight witness set from the link round into your close -- Isaiah 7:16 and Isaiah 8:3-4 with H5959 vs H1330, Luke 1:15 alongside Galatians 4:29 before Acts 10:38, and Luke 1:36-37 -- never dropping a foundational womb, clock, or announcement witness in the final round.',
    ];
    let strippedBase = baseIwgOut.dsys;
    for (const rc of removedClauses) {
      assert(strippedBase.includes(rc), `Expected base clause missing: ${rc}`);
      strippedBase = strippedBase.replace(rc, '\n');
    }
    for (const seg of strippedBase.split(/\n+|(?<=[.;])\s+/).map(s => s.trim()).filter(s => s.length >= 12)) {
      const cleanSeg = seg.replace(/,\s*$/, '');
      if (cleanSeg === 'GUARD TEST' || cleanSeg === 'test_gl' || cleanSeg === 'test_sd') continue;
      // Every untouched clause of base dsys must still be present verbatim in candidate dsys
      assert(iwgOut.dsys.includes(cleanSeg), `Missing preserved live clause in candidate dsys: ${cleanSeg}`);
    }
    // Forward "quoted above" ban in WINPANEL & non-oracle build & D1/C1
    assert(iwgOut.dsys.includes('NEVER write "quoted above"'), 'WINPANEL bans forward quoted above');
    assert(iwgOut.csys.includes('NEVER write "quoted above"'), 'Challenger WINPANEL bans forward quoted above');

    const d1Out = runSyncCode(d1Code, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Init with Guards': iwgOut,
        'Resolve Seats': { defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'D1 Verse Sheet': [],
      },
    })[0].json;
    assert(d1Out.opening_user.includes('Never write "quoted above"'), 'D1 Build bans forward quoted above');

    const c1Out = runSyncCode(c1Code, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Init with Guards': iwgOut,
        'Resolve Seats': { defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'D1 Extract': { raw: F45137.cr1 },
        'C1 Verse Sheet': [],
      },
    })[0].json;
    assert(c1Out.opening_user.includes('Never write "quoted above"'), 'C1 Build bans forward quoted above');

    // #1189.2: Execute C3 Build on REAL Run 45137 D1_engine_r1.txt (`C1B Extract`) and D3_engine_r3.txt (`D3B Extract`)!
    const c3Out = runSyncCode(c3Code, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Init with Guards': iwgOut,
        'Resolve Seats': { defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'D1 Extract': { raw: F45137.cr1 },
        'C1B Extract': { raw: F45137.gr1, sheet_req: [] },
        'D2B Extract': { raw: F45137.cr2 },
        'C2B Extract': { raw: F45137.gr2 },
        'D3B Extract': { raw: F45137.cr3, sheet_req: [] },
        'C3 Verse Sheet': [],
        'C3 Words Sheet': [],
        'C3 Lexicon Sheet': [],
      },
    })[0].json;
    const c3Prompt = c3Out.call.body.messages[c3Out.call.body.messages.length - 1].content;
    assert(c3Prompt.includes('YOUR SIDE AND DECLARED POSITION: You are the CHALLENGER, holding the standard reading AGAINST the record reading.'), 'C3 Build anchors cpos vs dpos');
    assert(c3Prompt.includes('YOUR OWN ROUND 1 DECLARED CHAIN ([DR1]'), 'C3 Build injects Challenger R1 DECLARED CHAIN');
    assert(c3Prompt.includes('C1: the child in Mary was found before coming together'), 'C3 Build injects exact C1..C6 from Run 45137 D1_engine_r1.txt');
    assert(!c3Prompt.includes('C1: Christ was made of the seed of David'), 'C3 Build must NOT mix up Defender R1 as Challenger chain');

    // Topic-neutrality verification across new C3 Build prompt boilerplate (excl. dynamic runtime fields I.topic/D3B/C1B)
    const c3NodeDiff = nodeByName(candWf, 'C3 Build').parameters.jsCode;
    const anchorSnippet = c3NodeDiff.slice(c3NodeDiff.indexOf('const __roleAnchor='), c3NodeDiff.indexOf('const __SHT='));
    for (const bad of ['Matthew', 'Luke', 'Romans', 'Isaiah', 'Joseph', 'Mary', 'David', 'virgin']) {
      assert(!anchorSnippet.includes(bad), `C3 Build template leaked topic-specific term: ${bad}`);
    }

    // B3 regression check: REAL Run 45081 engine_r1 separates C1..C5 with [L1]..[L4] lines AND blank lines!
    const c3Out45081 = runSyncCode(c3Code, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Init with Guards': iwgOut,
        'Resolve Seats': { defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'D1 Extract': { raw: F45081.cr1 },
        'C1B Extract': { raw: F45081.gr1, sheet_req: [] },
        'D2B Extract': { raw: F45081.cr2 },
        'C2B Extract': { raw: F45081.gr2 },
        'D3B Extract': { raw: F45081.cr3, sheet_req: [] },
        'C3 Verse Sheet': [],
        'C3 Words Sheet': [],
        'C3 Lexicon Sheet': [],
      },
    })[0].json;
    const c3Prompt45081 = c3Out45081.call.body.messages[c3Out45081.call.body.messages.length - 1].content;
    const c3Injected45081 = c3Prompt45081.slice(
      c3Prompt45081.indexOf('YOUR OWN ROUND 1 DECLARED CHAIN'),
      c3Prompt45081.indexOf('You pressed the challenge.')
    );
    for (const cLink of ['C1:', 'C2:', 'C3:', 'C4:', 'C5:']) {
      assert(c3Injected45081.includes(cLink), `B3 Run 45081 C3 Build missed link ${cLink} across blank/[L1..4] lines`);
    }
    assert(!c3Injected45081.includes('PRESSES: the other side'), 'B3 Run 45081 C3 Build must stop before PRESSES');
    assert(!c3Injected45081.includes('P1: The inference'), 'B3 Run 45081 C3 Build must stop before P1');

    // B3 synthetic 6-link blank-line-separated chain check (`C1: .. C6:`)
    const blankSixChain = [
      'DECLARED CHAIN', '',
      'C1: Link one claim', '',
      'C2: Link two claim', '',
      'C3: Link three claim', '',
      'C4: Link four claim', '',
      'C5: Link five claim', '',
      'C6: Link six claim', '',
      'PRESSES',
      'P1: Opponent premise',
    ].join('\n');
    const c3OutSix = runSyncCode(c3Code, {
      nodes: {
        'Init Seats': mockInitSeats,
        'Init with Guards': iwgOut,
        'Resolve Seats': { defender: mockInitSeats.defender, challenger: mockInitSeats.challenger },
        'D1 Extract': { raw: F45137.cr1 },
        'C1B Extract': { raw: blankSixChain, sheet_req: [] },
        'D2B Extract': { raw: F45137.cr2 },
        'C2B Extract': { raw: F45137.gr2 },
        'D3B Extract': { raw: F45137.cr3, sheet_req: [] },
        'C3 Verse Sheet': [],
        'C3 Words Sheet': [],
        'C3 Lexicon Sheet': [],
      },
    })[0].json;
    const pSix = c3OutSix.call.body.messages[c3OutSix.call.body.messages.length - 1].content;
    const injSix = pSix.slice(pSix.indexOf('YOUR OWN ROUND 1 DECLARED CHAIN'), pSix.indexOf('You pressed the challenge.'));
    for (let k = 1; k <= 6; k++) assert(injSix.includes(`C${k}:`), `B3 blank-line six-chain missed C${k}:`);
    assert(!injSix.includes('P1: Opponent premise'), 'B3 blank-line six-chain leaked PRESSES P1');
  });

  console.log(`\nALL ${passed} REV 42 OFFLINE TESTS PASSED (0 FAIL)`);
})().catch(e => {
  console.error('TEST FAILED:', e);
  process.exit(1);
});
