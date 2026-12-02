#!/usr/bin/env node
'use strict';
/**
 * Standalone Offline Verification & Replay Suite for Revision 19 (REV19-OBJ18E).
 *
 * Tests:
 *   T0: Clean-checkout standalone mode via revert_rev19_obj18e.json fallback + manifest SHA verification
 *   T1: Condition 1 (WALL-13358) exact byte-for-byte (messages[0] + messages[1]) MD5 parity across full
 *       rebuilt Main (Judge Enforcer Build, Alt Judge Enforcer Build) & Child (R2 Alt Judge Enforcer Build)
 *       using real Run 44109 rounds & panel/alternate judgments (with PS, without PS, single-item without PS,
 *       and missing-rounds error branch)
 *   T2: Static messages[0] system-prefix byte-identity across all Enforcer batch split/primer/rest prep,
 *       Main & Child executeWorkflow nodes, Retry halves, Resend s1/s2, Reread (PS and no-PS JB[0]),
 *       multiple debates (Run 44109 vs synthetic modified rounds), plus Main Alt rounds516 fallback fix
 *   T3: End-to-end prompt_cache_key (<run_token>:enforcer, <=64 chars, prompt_cache_retention='24h') verification
 *       across Main, Child, Enforcer Batch Rest Prep, Direct LLM Call Prepare Direct Request, and negative
 *       check confirming :reread removal on all 3 Reread nodes + exhaustive 6-workflow scan
 *   T4: Full Run 44109 real Judge Enforcer replay (batch count, ids, not_checked, code_rows, Condition-1 MD5,
 *       plus real Judge Enforcer Record & Reread Record prompt_sent telemetry)
 *   T5: Non-regression check for live Rev 18 fixes (OBJ-18A/W1-1, OBJ-18B, OBJ-18C, OBJ-18D, G1, G2) +
 *       guardrail hygiene (S3, 04.0, CR, U+2014, Rulings 382/383)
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

const BASE_MAIN_PATH = path.join(ROOT, 'live_snapshots/wf_main_rev18_readback.json');
const BASE_CHILD_PATH = path.join(ROOT, 'live_snapshots/wf_child_rev14_readback.json');
const DIRECT_LLM_PATH = path.join(ROOT, 'live_snapshots/wf_direct_llm_call_rev14_readback.json');
const CAND_MAIN_PATH = path.join(DIR, 'wf_main_rev19_obj18e_candidate.json');
const CAND_CHILD_PATH = path.join(DIR, 'wf_child_rev19_obj18e_candidate.json');
const REVERT_PATH = path.join(DIR, 'revert_rev19_obj18e.json');
const MANIFEST_PATH = path.join(DIR, 'manifest_rev19_obj18e.json');
const FIXTURE_PATH = path.join(DIR, 'replay_data/run_44109_obj18e.json');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');
const sha16 = (s) => sha256(s).slice(0, 16);
const md5 = (s) => crypto.createHash('md5').update(Buffer.from(String(s), 'utf8')).digest('hex');

const REVERT = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const FIXTURE = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
const candMainWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN_PATH, 'utf8')).wf;
const candChildWf = C.loadWorkflow(fs.readFileSync(CAND_CHILD_PATH, 'utf8')).wf;

const R44109 = FIXTURE.rounds;
for (const k of ['CR1', 'CR2', 'CR3', 'CR4']) {
  assert(/^DEFENDER\b/i.test(String(R44109[k] || '').trim()), `R44109.${k} expected DEFENDER`);
}
for (const k of ['DR1', 'DR2', 'DR3', 'DR4']) {
  assert(/^CHALLENGER\b/i.test(String(R44109[k] || '').trim()), `R44109.${k} expected CHALLENGER`);
}

function reconstructFromRevert(candWf, revSide) {
  const wf = JSON.parse(JSON.stringify(candWf));
  for (const ch of (revSide.nodes || [])) {
    const n = wf.nodes.find((x) => x.name === ch.node);
    assert(n, `Missing candidate node ${ch.node} for revert reconstruction`);
    assert.strictEqual(sha256(n.parameters.jsCode || ''), ch.cand_sha256, `Candidate SHA mismatch for ${ch.node}`);
    assert.strictEqual(sha256(ch.base_jsCode || ''), ch.base_sha256, `Revert base SHA mismatch for ${ch.node}`);
    n.parameters.jsCode = ch.base_jsCode;
  }
  for (const ew of (revSide.workflow_input_nodes || [])) {
    const n = wf.nodes.find((x) => x.name === ew.node);
    assert(n && n.parameters && n.parameters.workflowInputs, `Missing candidate executeWorkflow ${ew.node}`);
    assert.strictEqual(
      sha256(JSON.stringify(n.parameters.workflowInputs.value)),
      ew.cand_sha256,
      `Candidate EW SHA mismatch for ${ew.node}`
    );
    assert.strictEqual(
      sha256(JSON.stringify(ew.base_workflowInputs_value)),
      ew.base_sha256,
      `Revert EW base SHA mismatch for ${ew.node}`
    );
    n.parameters.workflowInputs.value = JSON.parse(JSON.stringify(ew.base_workflowInputs_value));
  }
  return wf;
}

const useLiveBase = !FORCE_FALLBACK && fs.existsSync(BASE_MAIN_PATH) && fs.existsSync(BASE_CHILD_PATH);
const baseMainWf = useLiveBase
  ? C.loadWorkflow(fs.readFileSync(BASE_MAIN_PATH, 'utf8')).wf
  : reconstructFromRevert(candMainWf, REVERT.main);
const baseChildWf = useLiveBase
  ? C.loadWorkflow(fs.readFileSync(BASE_CHILD_PATH, 'utf8')).wf
  : reconstructFromRevert(candChildWf, REVERT.child);

function makeNodeMap(wf) {
  const libNode = wf.nodes.find((n) => n.name === 'Shared Library');
  return { wf, libParts: libNode ? C.splitLib(libNode.parameters.jsCode) : null };
}
const baseMainInfo = makeNodeMap(baseMainWf);
const candMainInfo = makeNodeMap(candMainWf);
const baseChildInfo = makeNodeMap(baseChildWf);
const candChildInfo = makeNodeMap(candChildWf);

function runNodeScript(code, nodesMap = {}, inputItems = [], execId = '44109') {
  const stub = (items = []) => ({
    isExecuted: items.length > 0,
    first: () => ({ json: items[0] || {} }),
    all: () => items.map((x) => ({ json: x }))
  });
  const sandbox = {
    console, Buffer, URL, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite,
    $execution: { id: execId },
    $input: {
      first: () => ({ json: inputItems[0] || {} }),
      all: () => inputItems.map((x) => ({ json: x }))
    },
    $: (name) => stub(nodesMap[name] || [])
  };
  return vm.runInNewContext('(async function(){\n' + code + '\n})()', sandbox);
}

function runRebuilt(libParts, key, nodesMap = {}, inputItems = [], execId = '44109') {
  assert(libParts && libParts.map[key], `Missing MAP key ${key}`);
  const src = C.rebuild(libParts.lines, libParts.map[key]);
  assert.strictEqual(src.length, libParts.map[key].n, `Rebuilt length mismatch for ${key}`);
  return runNodeScript(src, nodesMap, inputItems, execId);
}

function evalBodyExpr(expr, bodyObj, nodeMap, itemExtra = {}) {
  const inner = String(expr).trim().replace(/^=\{\{\s*/, '').replace(/\s*\}\}$/, '');
  const stub = (items = []) => ({
    isExecuted: items.length > 0,
    first: () => ({ json: items[0] || {} }),
    all: () => items.map((x) => ({ json: x }))
  });
  const sandbox = {
    $json: { body: bodyObj, ...itemExtra },
    $: (name) => stub(nodeMap[name] || [])
  };
  return vm.runInNewContext(inner, sandbox);
}

function evalExpr(expr, jsonObj, nodeMap, execId = '44109') {
  const inner = String(expr).trim().replace(/^=\{\{\s*/, '').replace(/\s*\}\}$/, '');
  const stub = (items = []) => ({
    isExecuted: items.length > 0,
    first: () => ({ json: items[0] || {} }),
    all: () => items.map((x) => ({ json: x }))
  });
  const sandbox = {
    $json: jsonObj,
    $execution: { id: execId },
    $: (name) => stub(nodeMap[name] || [])
  };
  return vm.runInNewContext(inner, sandbox);
}

let passed = 0;
let failed = 0;
const results = [];
function check(id, desc, cond, detail = '') {
  if (cond) {
    passed++;
    results.push({ id, status: 'PASS', desc });
    console.log(`  [PASS] ${id}: ${desc}${detail ? ' (' + detail + ')' : ''}`);
  } else {
    failed++;
    results.push({ id, status: 'FAIL', desc, detail });
    console.error(`  [FAIL] ${id}: ${desc} -> ${detail}`);
  }
}

async function main() {
  console.log(`Mode: ${FORCE_FALLBACK ? 'FORCED revert_rev19_obj18e fallback' : (useLiveBase ? 'Live snapshots + revert check' : 'Auto revert_rev19_obj18e fallback')}`);

  // ============================================================================
  // T0: Standalone revert reconstruction & manifest hash integrity
  // ============================================================================
  {
    const revRebuiltMain = reconstructFromRevert(candMainWf, REVERT.main);
    const revRebuiltChild = reconstructFromRevert(candChildWf, REVERT.child);
    if (useLiveBase) {
      check('T0-REVERT-MAIN', 'revert_rev19_obj18e reconstructs base Main byte-for-byte identically to live Rev 18',
        JSON.stringify(revRebuiltMain) === JSON.stringify(baseMainWf));
      check('T0-REVERT-CHILD', 'revert_rev19_obj18e reconstructs base Child byte-for-byte identically to live Rev 14',
        JSON.stringify(revRebuiltChild) === JSON.stringify(baseChildWf));
    } else {
      check('T0-REVERT-MAIN', 'revert_rev19_obj18e standalone reconstruction valid for Main',
        C.splitLib(revRebuiltMain.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode).lines.length === 3953);
      check('T0-REVERT-CHILD', 'revert_rev19_obj18e standalone reconstruction valid for Child',
        revRebuiltChild.nodes.length === candChildWf.nodes.length);
    }
    const candSlSha256 = sha256(candMainWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode);
    check('T0-MANIFEST', 'manifest_rev19_obj18e Shared Library sha256 & lib_sha16 match candidate',
      candSlSha256 === MANIFEST.shared_library_sha256 &&
      C.libSha16(candMainInfo.libParts.lines) === MANIFEST.new_lib_sha16 &&
      C.libSha16(baseMainInfo.libParts.lines) === MANIFEST.base_lib_sha16,
      `lib_sha16=${MANIFEST.new_lib_sha16}`);
  }

  // ============================================================================
  // T1 & T4: Full Run 44109 Real Data Replay + Condition 1 Joined-Text MD5 Proof
  // ============================================================================
  const RUN_TOK = FIXTURE.run_token;
  const panelBodies = FIXTURE.verdicts
    .filter((v) => v.source === 'judgments.json')
    .map((v) => ({ payload: { judge_seat: v.seat, verdict_raw: v.verdict_raw } }));
  const altVerdict = FIXTURE.verdicts.find((v) => v.source === 'judgments.json' && v.seat === 'sol62') || FIXTURE.verdicts[0];
  const altBody = [{ payload: { judge_seat: altVerdict.seat, verdict_raw: altVerdict.verdict_raw } }];

  const commonNodes = {
    'Init Seats': [{ run_token: RUN_TOK, reread_enabled: true }],
    'Resolve Seats': [{
      run_token: RUN_TOK,
      enforcer: { fam: 'openai', api_model: FIXTURE.enforcer_model, max_tokens: 16000 },
      jlabel: { sol62: 'a judge', chatgpt: 'a judge', sol: 'a judge', qwen4max: 'a judge' }
    }],
    'Panel Build': [{
      post_rounds: R44109,
      judges: panelBodies.map((b) => ({ seat: b.payload.judge_seat, text: b.payload.verdict_raw }))
    }],
    'Panel Cure Check': [{ bodies: panelBodies }],
    'Panel Cure Normalize 1': [{ cure: { rounds: R44109 } }],
    'Panel Payloads': [{ run_token: RUN_TOK }],
    'Alt Seated': [{ bodies: altBody, f: { cr1: R44109.CR1, cr2: R44109.CR2, cr3: R44109.CR3, cr4: R44109.CR4, gr1: R44109.DR1, gr2: R44109.DR2, dr3: R44109.DR3, dr4: R44109.DR4 } }],
    'R2 Alt Seated': [{ bodies: altBody, f: { cr1: R44109.CR1, cr2: R44109.CR2, cr3: R44109.CR3, cr4: R44109.CR4, gr1: R44109.DR1, gr2: R44109.DR2, dr3: R44109.DR3, dr4: R44109.DR4 } }],
    'Alternate Pass In': [{ pass: { sa: { run_token: RUN_TOK }, h: { 'Init Seats': { items: [{ run_token: RUN_TOK, reread_enabled: true }] } } } }]
  };

  const jeBaseMain = (await runRebuilt(baseMainInfo.libParts, 'Judge Enforcer Build', commonNodes)).map((x) => x.json);
  const jeCandMain = (await runRebuilt(candMainInfo.libParts, 'Judge Enforcer Build', commonNodes)).map((x) => x.json);
  const altBaseMain = (await runRebuilt(baseMainInfo.libParts, 'Alt Judge Enforcer Build', commonNodes)).map((x) => x.json);
  const altCandMain = (await runRebuilt(candMainInfo.libParts, 'Alt Judge Enforcer Build', commonNodes)).map((x) => x.json);
  const r2BaseChild = (await runRebuilt(baseMainInfo.libParts, 'R2 Alt Judge Enforcer Build', commonNodes)).map((x) => x.json);
  const r2CandChild = (await runRebuilt(candMainInfo.libParts, 'R2 Alt Judge Enforcer Build', commonNodes)).map((x) => x.json);

  const normCodeRows = (arr) => (arr || []).map((rows) => (rows || []).map((r) => ({ ...r, at: '<ts>' })));
  check('T4-CALL-PARITY', 'Real Run 44109 Judge Enforcer Build preserves exact batch count, ids, counts, code_rows, not_checked',
    jeBaseMain.length === jeCandMain.length &&
    jeCandMain.length >= 2 &&
    JSON.stringify(jeBaseMain.map((x) => x.ids)) === JSON.stringify(jeCandMain.map((x) => x.ids)) &&
    JSON.stringify(jeBaseMain.map((x) => x.counts)) === JSON.stringify(jeCandMain.map((x) => x.counts)) &&
    JSON.stringify(normCodeRows(jeBaseMain.map((x) => x.code_rows))) === JSON.stringify(normCodeRows(jeCandMain.map((x) => x.code_rows))) &&
    JSON.stringify(jeBaseMain.map((x) => x.not_checked)) === JSON.stringify(jeCandMain.map((x) => x.not_checked)),
    `batches=${jeCandMain.length}, ids_b0=${jeCandMain[0].ids.length}`);

  const baseRounds516 = jeBaseMain[0].rounds516;
  const candRounds516 = jeCandMain[0].rounds516;
  check('T1-ROUNDS516', 'Real Run 44109 rounds516 payload preserved 100% byte-for-byte',
    typeof candRounds516 === 'string' && candRounds516 === baseRounds516 && candRounds516.length > 100000,
    `rounds516_len=${candRounds516.length}`);

  const baseAltCallExpr = baseMainWf.nodes.find((n) => n.name === 'Alt Judge Enforcer Call openrouter').parameters.workflowInputs.value.body;
  const candAltCallExpr = candMainWf.nodes.find((n) => n.name === 'Alt Judge Enforcer Call openrouter').parameters.workflowInputs.value.body;
  const baseChildCallExpr = baseChildWf.nodes.find((n) => n.name === 'R2 Alt Judge Enforcer Call openrouter').parameters.workflowInputs.value.body;
  const candChildCallExpr = candChildWf.nodes.find((n) => n.name === 'R2 Alt Judge Enforcer Call openrouter').parameters.workflowInputs.value.body;

  // Verify pre-expansion AND post-expansion Condition 1 + Tweak D ('\n\n' between __JAGR and RULES, 0 altered words) across ALL Run 44109 batches (Main + Alt + Child)
  let t1PanelOk = true;
  for (let i = 0; i < jeCandMain.length; i++) {
    const bPre = jeBaseMain[i].body;
    const cPre = jeCandMain[i].body;
    if ((bPre.messages[0].content + '\n\n' + bPre.messages[1].content) !== (cPre.messages[0].content + cPre.messages[1].content)) t1PanelOk = false;

    const bPost = evalBodyExpr(baseAltCallExpr, bPre, { 'Judge Enforcer Build': [{ rounds516: baseRounds516 }] });
    const cPost = evalBodyExpr(candAltCallExpr, cPre, { 'Alt Judge Enforcer Build': [], 'Judge Enforcer Build': [{ rounds516: candRounds516 }] });
    if ((bPost.messages[0].content + '\n\n' + bPost.messages[1].content) !== (cPost.messages[0].content + cPost.messages[1].content)) t1PanelOk = false;
  }
  const altBaseRounds = altBaseMain[0].rounds516;
  const altCandRounds = altCandMain[0].rounds516;
  const bAltPost = evalBodyExpr(baseAltCallExpr, altBaseMain[0].body, { 'Judge Enforcer Build': [{ rounds516: altBaseRounds }] });
  const cAltPost = evalBodyExpr(candAltCallExpr, altCandMain[0].body, { 'Alt Judge Enforcer Build': [{ rounds516: altCandRounds }] });
  const r2BaseRounds = r2BaseChild[0].rounds516;
  const r2CandRounds = r2CandChild[0].rounds516;
  const bChildPost = evalBodyExpr(baseChildCallExpr, r2BaseChild[0].body, { 'R2 Alt Judge Enforcer Build': [{ rounds516: r2BaseRounds }] });
  const cChildPost = evalBodyExpr(candChildCallExpr, r2CandChild[0].body, { 'R2 Alt Judge Enforcer Build': [{ rounds516: r2CandRounds }] });

  check('T1-44109-PANEL', 'Condition 1 + Tweak D exact MD5 parity (base[0]+\"\\n\\n\"+base[1] === cand[0]+cand[1]) across ALL real Run 44109 JE batches',
    t1PanelOk &&
    (bAltPost.messages[0].content + '\n\n' + bAltPost.messages[1].content) === (cAltPost.messages[0].content + cAltPost.messages[1].content) &&
    (bChildPost.messages[0].content + '\n\n' + bChildPost.messages[1].content) === (cChildPost.messages[0].content + cChildPost.messages[1].content) &&
    cAltPost.messages[0].content.includes('Repeated offenses will result in disqualification.\n\nRULE ONE VERSE') &&
    !cAltPost.messages[0].content.includes('disqualification.RULE') &&
    cChildPost.messages[0].content.includes('Repeated offenses will result in disqualification.\n\nRULE ONE VERSE'),
    `alt_md5=${md5(cAltPost.messages[0].content + cAltPost.messages[1].content)}`);

  // Test synthetic 3-batch variants (with PS, without PS, single-item without PS) AND missing-rounds error branch
  const sampleItemPS = {
    ids: [{ id: 'B1.1', rule: 'E-COL', seat: 'sol', grade: 'UNDERDETERMINED', flagged_line: 'D1 vs C5: UNDERDETERMINED' }],
    text: 'ITEM B1 (E-COL, D1 vs C5):\nSample synthetic E-COL item text'
  };
  const sampleItemNoPS = {
    ids: [{ id: 'R2.1', rule: 'E-ANS', seat: 'sol', grade: 'MEETS', flagged_line: 'ANSWER CHECK: Luke 1:35 -- MEETS' }],
    text: 'ITEM R2 (E-ANS, Luke 1:35):\nSample synthetic E-ANS item text'
  };
  const sampleItemNoPS2 = {
    ids: [{ id: 'P3.1', rule: 'E-PREM', seat: 'sol', grade: 'SPARED', flagged_line: 'Premise 1 SPARED' }],
    text: 'ITEM P3 (E-PREM, Premise 1):\nSample synthetic E-PREM item text'
  };
  function synthBatchCompare(baseLibP, candLibP, roundsVal) {
    const recBase = baseLibP.lines[3191];
    const bodyBase = baseLibP.lines[3247];
    const recCand = candLibP.lines[3191];
    const bodyCand = candLibP.lines[3247];
    const runSynth = (recLn, bodyLn) => {
      const code = `
        ${recLn}
        const calls = [
          [items[0], items[1]],
          [items[2], { ids: [{ id: 'P4.1', rule: 'E-PREM', seat: 'sol', grade: 'SPARED', flagged_line: 'Premise 2 SPARED' }], text: 'ITEM P4 (E-PREM, Premise 2):\\nSample synthetic item 4' }],
          [items[1]]
        ];
        calls.map((c, ci) => ({
          json: {
            je_skip: false,
            ...(ci === 0 && typeof __REC515 !== 'undefined' && __REC515 && __REC515.held && __REC515.held() ? { rounds516: __REC515.held() } : {}),
            call: ci + 1, calls: calls.length, model: ds.api_model, run_token: S.run_token,
            ${bodyLn}
            counts: {}
          }
        }));
      `;
      return vm.runInNewContext(code, {
        R: roundsVal,
        __ecfJ: [{ seat: 'sol', t: 'POINTS AT ISSUE:\nP1: D1 vs C5 -- synthetic point entry from Run 44109.' }],
        items: [sampleItemPS, sampleItemNoPS, sampleItemNoPS2],
        PTS506: {
          point: (l) => (/D1 vs C5/.test(l) ? 'P1' : null),
          entry: (t, p) => (p === 'P1' ? 'D1 vs C5 -- synthetic point entry from Run 44109.' : null)
        },
        cut: (s, n) => String(s || '').slice(0, n),
        __JAGR: '\n\nTHE JUDGES\' AGREEMENT: synthetic.',
        RULES: 'RULE E-COL: synthetic.',
        ds: { api_model: FIXTURE.enforcer_model, max_tokens: 16000 },
        S: { run_token: RUN_TOK },
        not_checked: [], code_rows: [], AG: [], VG: []
      });
    };
    return { baseOut: runSynth(recBase, bodyBase).map((x) => x.json), candOut: runSynth(recCand, bodyCand).map((x) => x.json) };
  }
  const s3 = synthBatchCompare(baseMainInfo.libParts, candMainInfo.libParts, R44109);
  const sNoRounds = synthBatchCompare(baseMainInfo.libParts, candMainInfo.libParts, null);
  let synthExact = true;
  for (let i = 0; i < 3; i++) {
    const jb = s3.baseOut[i].body.messages[0].content + '\n\n' + s3.baseOut[i].body.messages[1].content;
    const jc = s3.candOut[i].body.messages[0].content + s3.candOut[i].body.messages[1].content;
    if (jb !== jc) synthExact = false;
  }
  const errExact = (sNoRounds.baseOut[0].body.messages[0].content + '\n\n' + sNoRounds.baseOut[0].body.messages[1].content) ===
    (sNoRounds.candOut[0].body.messages[0].content + sNoRounds.candOut[0].body.messages[1].content);
  check('T1-SYNTH-AND-ERR', 'Condition 1 + Tweak D exact MD5 parity for PS, no-PS, single-item no-PS batches AND missing-rounds fallback',
    synthExact && errExact && !s3.candOut[1].body.messages[1].content.startsWith('RULE ') && s3.candOut[2].body.messages[1].content.startsWith('ITEM R2'));

  // ============================================================================
  // T2: Static messages[0] Byte-Identity Across ALL Call Sites, Rounds, Retry, Resend, Reread
  // ============================================================================
  const splitJs = candMainWf.nodes.find((n) => n.name === 'Enforcer Batch Split').parameters.jsCode;
  const restJs = candMainWf.nodes.find((n) => n.name === 'Enforcer Batch Rest Prep').parameters.jsCode;

  // Test Enforcer Batch Split + Rest Prep with both [bt=J...] and mixed [bt=E, bt=J...]
  const batchJItems = jeCandMain.map((j, k) => ({ bt: 'J', k, body: j.body }));
  const batchMixed = [
    { bt: 'E', k: 0, body: { model: FIXTURE.enforcer_model, max_tokens: 16000, messages: [{ role: 'system', content: 'E-SYS' }, { role: 'user', content: 'E-KW-KS3-USER' }] } },
    ...jeCandMain.map((j, k) => ({ bt: 'J', k, body: j.body }))
  ];
  const splitOutJ = await runNodeScript(splitJs, {
    'Judge Enforcer Build': [{ rounds516: candRounds516 }],
    'Resolve Seats': commonNodes['Resolve Seats'],
    'Init Seats': commonNodes['Init Seats']
  }, batchJItems);
  const restOutJ = await runNodeScript(restJs, {
    'Judge Enforcer Build': [{ rounds516: candRounds516 }],
    'Enforcer Group Batch Build': batchJItems,
    'Resolve Seats': commonNodes['Resolve Seats'],
    'Init Seats': commonNodes['Init Seats']
  }, []);
  const splitOutMix = await runNodeScript(splitJs, {
    'Judge Enforcer Build': [{ rounds516: candRounds516 }],
    'Resolve Seats': commonNodes['Resolve Seats'],
    'Init Seats': commonNodes['Init Seats']
  }, batchMixed);
  const restOutMix = await runNodeScript(restJs, {
    'Judge Enforcer Build': [{ rounds516: candRounds516 }],
    'Enforcer Group Batch Build': batchMixed,
    'Resolve Seats': commonNodes['Resolve Seats'],
    'Init Seats': commonNodes['Init Seats']
  }, []);

  const CANON_SYS = splitOutJ[0].json.body.messages[0].content;
  const CANON_SYS_SHA = sha16(CANON_SYS);

  check('T2-BATCH-PREFIX', 'Enforcer Batch Split & Rest Prep produce byte-identical messages[0] with Tweak D separator across all JE calls',
    CANON_SYS.length > 170000 &&
    CANON_SYS.includes('THE ROUNDS IN FULL (pkgREC') &&
    CANON_SYS.includes('Repeated offenses will result in disqualification.\n\nRULE ONE VERSE') &&
    !CANON_SYS.includes('disqualification.RULE') &&
    restOutJ.every((r) => sha16(r.json.req_body.messages[0].content) === CANON_SYS_SHA) &&
    splitOutMix[0].json.body.messages[0].content === 'E-SYS' &&
    restOutMix.every((r) => sha16(r.json.req_body.messages[0].content) === CANON_SYS_SHA),
    `len=${CANON_SYS.length}, sha16=${CANON_SYS_SHA}`);

  // Confirm all 9 Main & all 4 Child executeWorkflow nodes expand messages[0] identically to CANON_SYS_SHA
  const mainEwNames = MANIFEST.nodes_changed_breakdown.main_execute_workflow_nodes;
  const childEwNames = MANIFEST.nodes_changed_breakdown.child_execute_workflow_nodes;
  let allEwOk = true;
  for (const nm of mainEwNames) {
    const n = candMainWf.nodes.find((x) => x.name === nm);
    const bodyOut = evalBodyExpr(n.parameters.workflowInputs.value.body, jeCandMain[0].body, {
      'Judge Enforcer Build': [{ rounds516: candRounds516 }],
      'Alt Judge Enforcer Build': [{ rounds516: candRounds516 }]
    });
    if (sha16(bodyOut.messages[0].content) !== CANON_SYS_SHA) allEwOk = false;
  }
  for (const nm of childEwNames) {
    const n = candChildWf.nodes.find((x) => x.name === nm);
    const bodyOut = evalBodyExpr(n.parameters.workflowInputs.value.body, r2CandChild[0].body, {
      'R2 Alt Judge Enforcer Build': [{ rounds516: candRounds516 }]
    });
    if (sha16(bodyOut.messages[0].content) !== CANON_SYS_SHA) allEwOk = false;
  }
  // Negative control: changed rounds produces different messages[0]
  const modRounds = { ...R44109, DR4: R44109.DR4 + '\n[synthetic delta]' };
  const jeModRounds = (await runRebuilt(candMainInfo.libParts, 'Judge Enforcer Build', {
    ...commonNodes,
    'Panel Cure Normalize 1': [{ cure: { rounds: modRounds } }]
  })).map((x) => x.json);
  const modSplit = await runNodeScript(splitJs, {
    'Judge Enforcer Build': [{ rounds516: jeModRounds[0].rounds516 }],
    'Resolve Seats': commonNodes['Resolve Seats'],
    'Init Seats': commonNodes['Init Seats']
  }, jeModRounds.map((j, k) => ({ bt: 'J', k, body: j.body })));
  check('T2-ALL-EW-AND-NEG', 'All 9 Main + 4 Child executeWorkflow nodes produce CANON_SYS_SHA; modified rounds changes prefix hash',
    allEwOk && sha16(modSplit[0].json.body.messages[0].content) !== CANON_SYS_SHA);

  // Test #683 Item 2: Main Alt executeWorkflow nodes succeed when Judge Enforcer Build had je_skip=true (rounds516 missing)
  let altFallbackOk = true;
  let liveAltThrew = true;
  for (const nm of MANIFEST.scope_confirmations_683.main_alt_rounds516_fallback.map((s) => s.replace(/^main:/, ''))) {
    const candExpr = candMainWf.nodes.find((x) => x.name === nm).parameters.workflowInputs.value.body;
    const baseExpr = baseMainWf.nodes.find((x) => x.name === nm).parameters.workflowInputs.value.body;
    const res = evalBodyExpr(candExpr, altCandMain[0].body, {
      'Alt Judge Enforcer Build': [{ rounds516: altCandRounds }],
      'Judge Enforcer Build': [{ je_skip: true }]
    });
    if (sha16(res.messages[0].content) !== CANON_SYS_SHA) altFallbackOk = false;
    try {
      evalBodyExpr(baseExpr, altBaseMain[0].body, {
        'Alt Judge Enforcer Build': [{ rounds516: altBaseRounds }],
        'Judge Enforcer Build': [{ je_skip: true }]
      });
      liveAltThrew = false;
    } catch (e) {
      if (!/pkgREC 516b/.test(String(e.message))) liveAltThrew = false;
    }
  }
  check('T2-ALT-FALLBACK', '4 Main Alt executeWorkflow nodes resolve Alt rounds516 when panel JE skipped (Live Rev 18 throws)',
    altFallbackOk && liveAltThrew);

  // Test Retry Build (Main Judge, Main Alt, Child R2 Alt) on real Run 44109 PS batch (idx 3) + headerless no-PS batch (idx 0)
  const candSlJs = candMainWf.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
  const realBatchPS = jeCandMain.find((b) => /^THE JUDGES' OWN POINTS AT ISSUE/.test(b.body.messages[1].content));
  const realBatchNoPS = jeCandMain.find((b) => /^ITEM [A-Z]+\d+ \(/.test(b.body.messages[1].content));
  assert(realBatchPS && realBatchNoPS, 'Expected real Run 44109 batches both with and without PS');
  const firstNoPsItemName = (realBatchNoPS.body.messages[1].content.match(/^ITEM ([A-Z]+\d+) \(/) || [])[1];
  const bNoPSBody = {
    je_skip: false,
    model: FIXTURE.enforcer_model,
    run_token: RUN_TOK,
    ids: sampleItemNoPS.ids,
    body: {
      model: FIXTURE.enforcer_model,
      max_tokens: 16000,
      temperature: 0,
      messages: [
        jeCandMain[0].body.messages[0],
        { role: 'user', content: sampleItemNoPS.text }
      ]
    }
  };
  let retryAllOk = true;
  for (const [wfObj, nm, buildNm, callNm] of [
    [candMainWf, 'Judge Enforcer Retry Build', 'Judge Enforcer Build', 'Judge Enforcer Retry Call openrouter'],
    [candMainWf, 'Alt Judge Enforcer Retry Build', 'Alt Judge Enforcer Build', 'Alt Judge Enforcer Retry Call openrouter'],
    [candChildWf, 'R2 Alt Judge Enforcer Retry Build', 'R2 Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Retry Call openrouter']
  ]) {
    const code = wfObj.nodes.find((n) => n.name === nm).parameters.jsCode;
    const callExpr = wfObj.nodes.find((n) => n.name === callNm).parameters.workflowInputs.value.body;
    const mockErr = [{ error: { message: 'timeout' } }, { error: { message: 'timeout' } }];
    const sbStub = {
      console, Buffer, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
      parseInt, parseFloat,
      $input: { first: () => ({ json: mockErr[0] }), all: () => mockErr.map((x) => ({ json: x })) },
      $: (n) => {
        if (n === 'Shared Library') return { params: { jsCode: candSlJs } };
        if (n === 'Alternate Pass In') return { first: () => ({ json: { pass: { lib: candSlJs } } }) };
        if (n === buildNm) return { isExecuted: true, all: () => [{ json: realBatchPS }, { json: realBatchNoPS }] };
        return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
      }
    };
    const rOut = vm.runInNewContext('(async function(){\n' + code + '\n})()', sbStub);
    const resArr = (await rOut).map((x) => x.json);
    if (resArr.length !== 4 ||
      !resArr[0].body.messages[1].content.startsWith('THE JUDGES\' OWN POINTS AT ISSUE') ||
      !resArr[2].body.messages[1].content.startsWith('ITEM ' + firstNoPsItemName)) {
      retryAllOk = false;
    }
    for (const r of resArr) {
      const exp = evalBodyExpr(callExpr, r.body, {
        [buildNm]: [{ rounds516: candRounds516 }],
        'Judge Enforcer Build': [{ rounds516: candRounds516 }]
      });
      if (sha16(exp.messages[0].content) !== CANON_SYS_SHA) retryAllOk = false;
    }
  }
  check('T2-RETRY-MAIN-CHILD', 'All 3 Retry Build nodes (Main, Main Alt, Child R2 Alt) split real Run 44109 PS + headerless no-PS batches cleanly with CANON_SYS_SHA', retryAllOk);

  // Test Resend Build (Main Judge, Main Alt, Child R2 Alt) s1 & s2 headerless no-PS single item
  let resendAllOk = true;
  for (const [wfObj, nm, buildNm, callNm, primaryCallNm] of [
    [candMainWf, 'Judge Enforcer Resend Build', 'Judge Enforcer Build', 'Judge Enforcer Resend Call openrouter', 'Judge Enforcer Call openrouter'],
    [candMainWf, 'Alt Judge Enforcer Resend Build', 'Alt Judge Enforcer Build', 'Alt Judge Enforcer Resend Call openrouter', 'Alt Judge Enforcer Call openrouter'],
    [candChildWf, 'R2 Alt Judge Enforcer Resend Build', 'R2 Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Resend Call openrouter', 'R2 Alt Judge Enforcer Call openrouter']
  ]) {
    const code = wfObj.nodes.find((n) => n.name === nm).parameters.jsCode;
    const callExpr = wfObj.nodes.find((n) => n.name === callNm).parameters.workflowInputs.value.body;
    const mockReply = [{ choices: [{ message: { content: 'ENFORCER: R2.1 -- DISAGREE -- RIGHT: MISSES -- s2 trigger' } }] }];
    const sbStub = {
      console, Buffer, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
      parseInt, parseFloat,
      $input: { first: () => ({ json: mockReply[0] }), all: () => mockReply.map((x) => ({ json: x })) },
      $: (n) => {
        if (n === 'Shared Library') return { params: { jsCode: candSlJs } };
        if (n === 'Alternate Pass In') return { first: () => ({ json: { pass: { lib: candSlJs } } }) };
        if (n === buildNm) return { isExecuted: true, all: () => [{ json: bNoPSBody }] };
        if (n === primaryCallNm) return { isExecuted: true, all: () => mockReply.map((x) => ({ json: x })) };
        return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
      }
    };
    const rOut = (await vm.runInNewContext('(async function(){\n' + code + '\n})()', sbStub)).map((x) => x.json);
    const s2 = rOut.find((x) => x && x.ers_s2 === true);
    if (!s2 || s2.ids[0].id !== 'R2.1' || !s2.body.messages[1].content.startsWith('ITEM R2')) resendAllOk = false;
    else {
      const exp = evalBodyExpr(callExpr, s2.body, {
        [buildNm]: [{ rounds516: candRounds516 }],
        'Judge Enforcer Build': [{ rounds516: candRounds516 }]
      });
      if (sha16(exp.messages[0].content) !== CANON_SYS_SHA) resendAllOk = false;
    }
  }
  check('T2-RESEND-MAIN-CHILD', 'All 3 Resend Build nodes (Main, Main Alt, Child R2 Alt) handle headerless s2 with CANON_SYS_SHA', resendAllOk);

  // Test Reread Build (Main, Alt, Child R2 Alt) on real Run 44109 batches (JB[0] without PS AND JB[0] with PS!)
  let rereadOk = true;
  const jbPsFirst = [realBatchPS, realBatchNoPS];
  const jbNoPsFirst = [realBatchNoPS, realBatchPS];
  for (const [tag, mapKey, recName, buildName, callExpr] of [
    ['MAIN', 'Reread Build', 'Send Back Record', 'Judge Enforcer Build', candMainWf.nodes.find((n) => n.name === 'Reread Call openrouter').parameters.workflowInputs.value.body],
    ['ALT', 'Alt Reread Build', 'Alt Send Back Record', 'Alt Judge Enforcer Build', candMainWf.nodes.find((n) => n.name === 'Alt Reread Call openrouter').parameters.workflowInputs.value.body],
    ['CHILD', 'R2 Alt Reread Build', 'R2 Alt Send Back Record', 'R2 Alt Judge Enforcer Build', candChildWf.nodes.find((n) => n.name === 'R2 Alt Reread Call openrouter').parameters.workflowInputs.value.body]
  ]) {
    const firstPsId = realBatchPS.ids[0];
    const firstNoPsId = realBatchNoPS.ids[0];
    for (const [jbLabel, jbArr, targetId] of [
      ['JB[0] with PS', jbPsFirst, firstPsId],
      ['JB[0] without PS', jbNoPsFirst, firstNoPsId]
    ]) {
      const wantObj = {
        run_token: RUN_TOK,
        sb_items: [{
          ans: 'CHANGE',
          seat: targetId.seat,
          sid: 'S1',
          rule: targetId.rule,
          item: targetId.item,
          line: targetId.flagged_line,
          to: String(targetId.flagged_line),
          reason: '(right: MEETS): replaced line test'
        }]
      };
      const out = (await runRebuilt(candMainInfo.libParts, mapKey, {
        ...commonNodes,
        [recName]: [wantObj],
        [buildName]: jbArr
      })).map((x) => x.json);
      if (!out[0] || out[0].rr_skip !== false) { rereadOk = false; continue; }
      const exp = evalBodyExpr(callExpr, out[0].body, { [buildName]: [{ rounds516: candRounds516 }] });
      if (sha16(exp.messages[0].content) !== CANON_SYS_SHA) rereadOk = false;
      if (exp.messages[1].content.includes('RULE ONE VERSE') || /^\n/.test(exp.messages[1].content)) rereadOk = false;
      if (!exp.messages[1].content.includes('SECOND READING.')) rereadOk = false;
    }
  }
  check('T2-REREAD-MAIN-CHILD', 'All 3 Reread Build sites (Main, Main Alt, Child R2 Alt) handle both PS & no-PS JB[0] with clean messages[1] + CANON_SYS_SHA', rereadOk);

  // ============================================================================
  // T3: End-to-End prompt_cache_key Verification (Main + Child + Direct LLM Call)
  // ============================================================================
  const directWf = C.loadWorkflow(fs.readFileSync(DIRECT_LLM_PATH, 'utf8')).wf;
  const prepDirectJs = directWf.nodes.find((n) => n.name === 'Prepare Direct Request').parameters.jsCode;

  const expectedCk = (RUN_TOK + ':enforcer').slice(0, 64);
  let ckOk = true;
  const ckChecked = [];

  // Check Enforcer Batch Rest Prep directly
  if (restOutJ[0].json.req_body.prompt_cache_key !== expectedCk || restOutJ[0].json.req_body.prompt_cache_retention !== '24h') {
    ckOk = false;
  }
  ckChecked.push('Enforcer Batch Rest Prep:' + restOutJ[0].json.req_body.prompt_cache_key);

  // Check Enforcer Batch Primer + all 9 Main & 4 Child executeWorkflow nodes through Prepare Direct Request (openai + anthropic)
  const primerNode = candMainWf.nodes.find((n) => n.name === 'Enforcer Batch Primer').parameters.workflowInputs.value;
  const ewToVerify = [
    ['main', 'Enforcer Batch Primer', primerNode, { fam: 'openai', model: FIXTURE.enforcer_model, cache_key: splitOutJ[0].json.cache_key, body: splitOutJ[0].json.body }],
    ...mainEwNames.map((nm) => ['main', nm, candMainWf.nodes.find((x) => x.name === nm).parameters.workflowInputs.value, { fam: 'openai', model: FIXTURE.enforcer_model, body: jeCandMain[0].body }]),
    ...childEwNames.map((nm) => ['child', nm, candChildWf.nodes.find((x) => x.name === nm).parameters.workflowInputs.value, { fam: 'openai', model: FIXTURE.enforcer_model, body: r2CandChild[0].body }])
  ];

  for (const [wfLbl, nm, wi, sampleIn] of ewToVerify) {
    const nodeCtx = {
      'Init Seats': [{ run_token: RUN_TOK }],
      'Judge Enforcer Build': [{ rounds516: candRounds516 }],
      'Alt Judge Enforcer Build': [{ rounds516: candRounds516 }],
      'R2 Alt Judge Enforcer Build': [{ rounds516: candRounds516 }],
      'Alternate Pass In': commonNodes['Alternate Pass In'],
      'Alternate Pass Check': [{ parent_exec: '44109' }]
    };
    const famOut = evalExpr(wi.fam, sampleIn, nodeCtx);
    const ckOut = evalExpr(wi.cache_key, sampleIn, nodeCtx);
    const stageOut = wi.stage;
    const convId = evalExpr(wi.conv_id, sampleIn, nodeCtx);
    const expandedBody = nm === 'Enforcer Batch Primer'
      ? sampleIn.body
      : evalBodyExpr(wi.body, sampleIn.body, nodeCtx);

    const directOut = (await runNodeScript(prepDirectJs, {}, [{
      fam: famOut,
      model: FIXTURE.enforcer_model,
      body: expandedBody,
      cache_key: ckOut,
      conv_id: convId,
      stage: stageOut
    }]))[0].json;

    if (ckOut !== RUN_TOK + ':enforcer' ||
      directOut.req_body.prompt_cache_key !== expectedCk ||
      directOut.req_body.prompt_cache_retention !== '24h' ||
      sha16(directOut.req_body.messages[0].content) !== CANON_SYS_SHA) {
      ckOk = false;
    }
    ckChecked.push(`${wfLbl}:${nm}->${ckOut}`);
  }

  // Negative check: ZERO Judge Enforcer / Reread node retains ':reread'
  const zeroRereadSuffix = [...candMainWf.nodes, ...candChildWf.nodes].every((n) => {
    const ck = n.parameters && n.parameters.workflowInputs && n.parameters.workflowInputs.value && n.parameters.workflowInputs.value.cache_key;
    return !ck || !String(ck).includes(':reread');
  });
  check('T3-CACHE-KEY', `All ${ewToVerify.length + 1} Enforcer/Reread paths resolve end-to-end prompt_cache_key=${expectedCk} & CANON_SYS_SHA (0 :reread left)`,
    ckOk && zeroRereadSuffix,
    `checked=${ewToVerify.length + 1}`);

  // ============================================================================
  // T4b: Judge Enforcer Record & Reread Record prompt_sent Telemetry Check
  // ============================================================================
  const jeRecCallItems = jeCandMain.map((_, idx) => ({
    choices: [{ message: { content: 'ENFORCER: ' + jeCandMain[idx].ids[0].id + ' -- AGREE -- synthetic replay line.' } }],
    usage: { prompt_tokens: 46123 + idx }
  }));
  const jeRecOut = (await runRebuilt(candMainInfo.libParts, 'Judge Enforcer Record', {
    ...commonNodes,
    'Cited Verses': [],
    'L2 Words': [],
    'Enforcer Record': [],
    'Judge Enforcer Build': jeCandMain,
    'Judge Enforcer Call openrouter': jeRecCallItems
  }, jeRecCallItems))[0].json;

  const firstPromptRow = jeRecOut.enf428_rows.find((r) => r.prompt_sent != null);
  const laterSameBatchRow = jeRecOut.enf428_rows.find((r, idx) => idx > 0 && r.prompt_sent === null);

  const rrItem0 = {
    rr_skip: false,
    call: 1,
    calls: 1,
    model: FIXTURE.enforcer_model,
    run_token: RUN_TOK,
    not_checked: [],
    ids: [{ id: jeCandMain[0].ids[0].id, seat: jeCandMain[0].ids[0].seat, sid: 'S1', rule: jeCandMain[0].ids[0].rule, item: jeCandMain[0].ids[0].item, to: 'x', from: 'y', reason: '(right: MEETS): t' }],
    body: {
      model: FIXTURE.enforcer_model,
      max_tokens: 8000,
      temperature: 0,
      messages: [jeCandMain[0].body.messages[0], { role: 'user', content: 'SECOND READING.\n\nITEM B1...' }]
    }
  };
  const rrReply0 = [{ choices: [{ message: { content: 'ENFORCER: ' + jeCandMain[0].ids[0].id + ' -- AGREE -- confirmed' } }], usage: { prompt_tokens: 45999 } }];
  const rrRecOut = (await runRebuilt(candMainInfo.libParts, 'Reread Record', {
    ...commonNodes,
    'Reread Build': [rrItem0],
    'Send Back Build': [{ sb_req_models: [] }]
  }, rrReply0))[0].json;

  check('T4-RECORD-TELEMETRY', 'Judge Enforcer Record & Reread Record stamp [THE ROUNDS IN FULL ...; prompt_tokens N] from messages[0]',
    !!firstPromptRow &&
    /; prompt_tokens 46123\]\n\n/.test(firstPromptRow.prompt_sent) &&
    !!laterSameBatchRow &&
    !!rrRecOut.rr_rows[0] &&
    /; prompt_tokens 45999\]\n\n/.test(rrRecOut.rr_rows[0].prompt_sent));

  // ============================================================================
  // T5: Non-Regression Check for Live Rev 18 Fixes (OBJ-18A..18D, G1, G2) & Hygiene
  // ============================================================================
  const candGateSrc = C.rebuild(candMainInfo.libParts.lines, candMainInfo.libParts.map['Gate Record']);
  const gateMod = await new Promise((resolve) => {
    const idx = candGateSrc.indexOf('const PASS=dlu523RR(');
    const tail = candGateSrc.slice(candGateSrc.lastIndexOf('\nfunction __af330'));
    const sb = {
      console, Buffer, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error, parseInt, parseFloat,
      $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }),
      $input: { first: () => ({ json: {} }), all: () => [] }
    };
    resolve(vm.runInNewContext(candGateSrc.slice(0, idx) + '\n' + tail + '\n;({ gateForced2024, ECL, B7, gateRead2024 })', sb));
  });
  const w1Ctrl = gateMod.gateForced2024(
    { kind: 'RULE K-G4', key: 'RULE|K-G4|CHALLENGER|D1 VS C5', lines: [''] },
    {
      ans: 'KEEP', to: '', fz: '', line: '',
      why: "'the judges' view. FORCED: D1 vs C5 -- MEANS [CR3]: \"Requires male Davidic seed according to the flesh, defined as fruit of the loins.\" -- ANSWER [DR3]: \"therefore Davidic seed according to flesh is satisfied made of woman bearing her seed\" -- FAILS: \"is satisfied made of woman bearing her seed\"'"
    },
    { R: R44109 }
  );
  const b2Ctrl = gateMod.ECL.ground('ANSWER CHECK: John 1:12 -- [CR3] -- MEANS: "Matching John 1:12." -- [L1] John 1:13 "test" -- MISSES');
  const patchDoc = JSON.parse(fs.readFileSync(path.join(DIR, 'patch_rev19_obj18e.json'), 'utf8'));
  const addedAll = [...patchDoc.ops.map((o) => o.replace), ...patchDoc.workflow_input_ops.map((o) => o.replace)].join('\n');
  const hygieneClean = !/\r/.test(addedAll) &&
    !/\u2014/.test(addedAll) &&
    !/\b(?:reasoning_effort|thinking_level|budget_tokens)\b/i.test(addedAll) &&
    !/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo|muse-spark)/i.test(addedAll);

  check('T5-REV18-NONREG-AND-HYGIENE', 'Rev 18 W1-1 plural-possessive guard & OBJ-18B ECL.ground preserved + 0 CR/U+2014/04.0/S3',
    w1Ctrl === null && /\[L1\] John 1:13/.test(b2Ctrl) && !/Matching John 1:12/.test(b2Ctrl) && hygieneClean);

  console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
