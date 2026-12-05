#!/usr/bin/env node
/**
 * Comprehensive Offline VM Replay, Stored-Run & Adversarial Verification Suite
 * for REV45-TRIMS-OFFLINE-CANDIDATE v2 (Trims A, C, D only -- Trim B excluded).
 *
 * Tests real compiled node jsCode, rebuilt Shared Library stubs, Child stubs
 * rebuilt against Candidate Main Shared Library, IF node conditions, and stored
 * transcripts/enforcer logs from Runs 45417, 45270, and 45137.
 * Strictly offline (zero live n8n/DB writes).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev44_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev45_trims.json');
const CHILD_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const childWf = JSON.parse(fs.readFileSync(CHILD_PATH, 'utf8'));

function getNode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  if (!n) throw new Error('Missing node: ' + name);
  return n;
}
function getNodeCode(wf, name) {
  const n = getNode(wf, name);
  if (!n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}
function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8').replace(/\r\n/g, '\n');
}
function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const baseLibRaw = getNodeCode(baseWf, 'Shared Library');
const candLibRaw = getNodeCode(candWf, 'Shared Library');
const baseParts = C.splitLib(baseLibRaw);
const candParts = C.splitLib(candLibRaw);

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ' -> ' + detail : ''}`);
  }
}

// Execute either a non-stub node or a Shared-Library-rebuilt stub in isolated n8n VM
function execNodeCode(wf, nodeName, { libWf = wf, nodes = {}, input = [], fromMap = false } = {}, isAsync = false) {
  const libRaw = getNodeCode(libWf, 'Shared Library');
  const libParts = C.splitLib(libRaw);
  const code = fromMap
    ? C.rebuild(libParts.lines, libParts.map[nodeName])
    : getNodeCode(wf, nodeName);

  const $ = (nm) => {
    if (nm === 'Shared Library') {
      return { params: { jsCode: libRaw }, first: () => ({ json: {} }) };
    }
    if (!Object.prototype.hasOwnProperty.call(nodes, nm)) {
      throw new Error(`Unexpected $('${nm}') lookup in ${nodeName}`);
    }
    const spec = nodes[nm];
    if (spec && spec.__missing) {
      return {
        isExecuted: false,
        first: () => { throw new Error(`Node '${nm}' hasn't been executed`); },
        all: () => [],
        itemMatching: () => { throw new Error(`Node '${nm}' hasn't been executed`); },
      };
    }
    const arr = Array.isArray(spec) ? spec : [spec];
    const items = arr.map(j => ({ json: clone(j) }));
    return {
      isExecuted: true,
      first: () => items[0],
      all: (outIdx = 0, runIdx = 0) => (runIdx === 0 ? items : []),
      itemMatching: (i) => items[i],
    };
  };
  const inputItems = (Array.isArray(input) ? input : [input]).map(j => ({ json: clone(j) }));
  const $input = {
    first: () => inputItems[0],
    all: () => inputItems,
    item: inputItems[0],
  };
  const wrapper = isAsync ? `(async function(){ const $=__get$; ${code} })()` : `(function(){ const $=__get$; ${code} })()`;
  return vm.runInNewContext(
    wrapper,
    { __get$: $, $input, $execution: { id: '45999', customData: { set: () => {} } }, fetch, console, Buffer, Math, Date, JSON, RegExp, Map, Set, Array, Object, String, Number, Boolean, Error }
  );
}
const runNodeCode = (wf, nodeName, opts) => execNodeCode(wf, nodeName, opts, false);
const runNodeCodeAsync = (wf, nodeName, opts) => execNodeCode(wf, nodeName, opts, true);

(async () => {

// ============================================================================
// SUITE 0: Structural Integrity, MAP/LIB Compile, Connections & Init Seats Flags
// ============================================================================
console.log('=== Suite 0: Structural Integrity, Compile & Init Seats Flags ===');
{
  check('S0 508 nodes preserved', candWf.nodes.length === 508 && baseWf.nodes.length === 508);
  check('S0 connections byte-identical', JSON.stringify(candWf.connections) === JSON.stringify(baseWf.connections));
  check('S0 LIB line count unchanged (3953)', candParts.lines.length === 3953 && baseParts.lines.length === 3953);

  // Compile all MAP entries rebuilt from Candidate LIB
  let mapCompileFails = 0;
  for (const k of Object.keys(candParts.map)) {
    const src = C.rebuild(candParts.lines, candParts.map[k]);
    try {
      new vm.Script(`(async function(){\n${src}\n})()`, { filename: 'MAP:' + k });
    } catch (e) {
      mapCompileFails++;
      console.error('Compile fail MAP:' + k, e.message);
    }
  }
  check(`S0 All ${Object.keys(candParts.map).length} MAP entries compile cleanly`, mapCompileFails === 0);

  // Compile all changed Main nodes + Child R2 stubs rebuilt from Candidate Main LIB
  const mainChangedNames = candWf.nodes
    .filter(cn => {
      if (cn.name === 'Shared Library') return false;
      const bn = getNode(baseWf, cn.name);
      return JSON.stringify(cn) !== JSON.stringify(bn) && cn.parameters && typeof cn.parameters.jsCode === 'string';
    })
    .map(n => n.name);
  for (const nm of mainChangedNames) {
    let ok = true, err = '';
    try {
      new vm.Script(`(async function(){\n${getNodeCode(candWf, nm)}\n})()`, { filename: 'Main:' + nm });
    } catch (e) { ok = false; err = e.message; }
    check(`S0 Main node compiles: ${nm}`, ok, err);
  }
  for (const nm of ['R2 Alternate Cure Build', 'R2 Alternate Cure Normalize', 'R2 Alternate Merge Seat', 'R2 Alt Judge Enforcer Build', 'R2 Alt Send Back Build', 'R2 Alt Send Back Record']) {
    let ok = true, err = '';
    try {
      new vm.Script(`(async function(){\n${getNodeCode(childWf, nm)}\n})()`, { filename: 'Child:' + nm });
      const rebuilt = C.rebuild(candParts.lines, candParts.map[nm]);
      new vm.Script(`(async function(){\n${rebuilt}\n})()`, { filename: 'ChildMap:' + nm });
    } catch (e) { ok = false; err = e.message; }
    check(`S0 Child & MAP parity compile: ${nm}`, ok, err);
  }

  // Test Init Seats flags defaults and explicit opt-ins
  const mkInitBody = (extra = {}) => ({
    topic: 'Test topic',
    queue_id: 1,
    dpos: 'Position D',
    cpos: 'Position C',
    defender: { engine: 'grok', profile: 'oracle' },
    challenger: { engine: 'chatgpt', profile: 'plain' },
    ...extra,
  });
  const mkAcc = () => ({
    seats: [
      { seat: 'qwen4max', placed: true },
      { seat: 'sol62', placed: true },
      { seat: 'neon', placed: true },
      { seat: 'hydrogen', placed: true },
      { seat: 'mimo', placed: true },
      { seat: 'glm', placed: true },
    ],
  });
  const initNodes = {
    'Judge Order Read': { version: 1, panel: ['qwen4max', 'sol62', 'neon'], alternate: ['hydrogen', 'mimo', 'glm'] },
    'Accept Models': [
      { seat: 'grok', family: 'xai', api_model: 'x-ai/grok-4', provider: 'xai', max_tokens: 16000 },
      { seat: 'chatgpt', family: 'openai', api_model: 'openai/gpt-5', provider: 'openai', max_tokens: 16000 },
      { seat: 'qwen4max', family: 'qwen', api_model: 'qwen/qwen4-max', provider: 'qwen', max_tokens: 16000 },
      { seat: 'sol62', family: 'sol', api_model: 'sol/sol62', provider: 'openrouter', max_tokens: 16000 },
      { seat: 'neon', family: 'neon', api_model: 'neon/neon-1', provider: 'openrouter', max_tokens: 16000 },
      { seat: 'hydrogen', family: 'hydrogen', api_model: 'hydrogen/h1', provider: 'openrouter', max_tokens: 16000 },
      { seat: 'mimo', family: 'mimo', api_model: 'xiaomi/mimo', provider: 'xiaomi', max_tokens: 16000 },
      { seat: 'glm', family: 'glm', api_model: 'zai/glm', provider: 'openrouter', max_tokens: 16000 },
    ],
  };
  const initDef = runNodeCode(candWf, 'Init Seats', { input: [{ src: { body: mkInitBody() }, acc: mkAcc() }], nodes: initNodes })[0].json;
  check('S0 Init Seats defaults all 3 v2 trim flags to false and omits close_enforcer_llm',
    !Object.prototype.hasOwnProperty.call(initDef, 'close_enforcer_llm') &&
    initDef.layb_resend === false &&
    initDef.assume_enforce === false &&
    initDef.cure_trial_resend === false &&
    initDef.ply_resend === false);

  const initOpt = runNodeCode(candWf, 'Init Seats', {
    input: [{ src: { body: mkInitBody({ close_enforcer_llm: true, layb_resend: true, assume_enforce: true, cure_trial_resend: true }) }, acc: mkAcc() }],
    nodes: initNodes,
  })[0].json;
  check('S0 Init Seats honors explicit true opt-in overrides for v2 flags (no close_enforcer_llm)',
    !Object.prototype.hasOwnProperty.call(initOpt, 'close_enforcer_llm') &&
    initOpt.layb_resend === true &&
    initOpt.assume_enforce === true &&
    initOpt.cure_trial_resend === true);

  const allChangedMain = candWf.nodes
    .filter(cn => JSON.stringify(cn) !== JSON.stringify(getNode(baseWf, cn.name)))
    .map(n => n.name);
  check('S0 Exact 12 Main nodes modified (Close Enforcer Build untouched vs Rev 44)',
    allChangedMain.length === 12 &&
    !allChangedMain.includes('Close Enforcer Build') &&
    getNodeCode(candWf, 'Close Enforcer Build') === getNodeCode(baseWf, 'Close Enforcer Build'),
    JSON.stringify(allChangedMain));
}

// ============================================================================
// SUITE 1: REV45-TRIM-A (Strip TRIAL from Cure prompts + Mixed LIVE/TRIAL guards)
// ============================================================================
console.log('=== Suite 1: Trim A (All 4 Cure Paths, Mixed LIVE+TRIAL, FUM, Cloned Nodes) ===');
{
  const evalPanelCureNeeded = (summary, cureTrialResend = false) => {
    const pcn = getNode(candWf, 'Panel Cure Needed?');
    let expr = pcn.parameters.conditions.conditions[0].leftValue.replace(/^=\{\{\s*|\s*\}\}$/g, '');
    const $ = (nm) => {
      if (nm === 'Init Seats') return { first: () => ({ json: { cure_trial_resend: cureTrialResend } }) };
      throw new Error('Unexpected $(' + nm + ')');
    };
    return !!vm.runInNewContext(expr, { $, $json: { summary } });
  };

  // Fixture items: MIXED (LIVE K-B + TRIAL K-W + TRIAL K-RUL + TRIAL K-CMT) and TRIAL-ONLY
  const itemKB = { rule: 'K-B', side: 'DEFENDER', link: 'D1 vs C1', line: 'D1 vs C1 (Exodus 12:1): STANDS -- missing GROUND' };
  const itemKW = { rule: 'K-W', side: 'DEFENDER', link: 'D1 [CR1]', line: '[CR1] D1: "I withdraw X."' };
  const itemKRUL = { rule: 'K-RUL', side: 'JUDGE', link: 'Premise 1', line: 'RULING -- Premise 1 -- UNEXHIBITED (no card)' };
  const itemKCMT = { rule: 'K-CMT', side: 'JUDGE', link: 'contested grades without a commitment', line: '1 contested grade line names no commitment' };
  const itemKS3 = { rule: 'K-S3', side: 'DEFENDER', link: 'CR4 concession', line: 'DEFENDER CR4: I concede point X.' };

  const sampleJudgeBody = { model: 'x-ai/grok-4', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n[CR1]\nTest CR1\n\n[DR1]\nTest DR1' }] };
  const sampleAnswer = 'RESULT: DEFENDER WINS\nKEYSTONE: D1 STANDS\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\nD1 vs C1 (Exodus 12:1): STANDS\nRULING -- Premise 1 -- UNEXHIBITED';
  const samplePayload = JSON.stringify({
    payload: {
      judge_seat: 'x-ai/grok-4', verdict_tag: 'DEFENDER WINS',
      defense_standing: 'STANDS', conceded_links: 0, challenge_standing: 'STANDS', challenger_conceded_links: 0,
      verdict_raw: sampleAnswer, drv_uncured: 0,
    },
  });
  const samplePosture = {
    placed: true,
    lines: {
      3: 'Commitment 3 commitment text for K-B',
      11: 'Commitment 11 commitment text for K-RUL',
    },
  };

  const basePanelNodes = (drv, cureTrialResend = false) => ({
    'Init Seats': { run_token: 'RT-A', cure_trial_resend: cureTrialResend, single_judge: 'x-ai/grok-4' },
    'Panel Payloads': {
      run_token: 'RT-A',
      bodies: [samplePayload],
      summary: [{ seat: 'x-ai/grok-4', api_model: 'x-ai/grok-4', drv: clone(drv) }],
    },
    'Panel Build': {
      judges: [{ seat: 'x-ai/grok-4', fam: 'openrouter', api_model: 'x-ai/grok-4', body: clone(sampleJudgeBody), posture: samplePosture }],
    },
    'Reserve Build': { __missing: true },
    'QR Merge': { __missing: true },
  });

  // 1a. Panel Cure Build 1: TRIAL-only skips LLM completely
  const pcbSkip = runNodeCode(candWf, 'Panel Cure Build 1', {
    fromMap: true,
    nodes: basePanelNodes([itemKW, itemKRUL, itemKCMT], false),
  })[0].json;
  check('S1 Panel Cure Build 1 skips on TRIAL-only (including K-W, K-CMT)',
    Boolean(pcbSkip.cure.skip) && pcbSkip.cure.trial_only_skip === true && pcbSkip.cure.trial_stripped === true &&
    pcbSkip.cure.items.every(x => x.trial_skipped === true));

  // 1b. Panel Cure Build 1/2/3: Mixed LIVE (K-B) + TRIAL (K-W, K-RUL, K-CMT)
  const pcbMixed = runNodeCode(candWf, 'Panel Cure Build 1', {
    fromMap: true,
    nodes: basePanelNodes([itemKB, itemKW, itemKRUL, itemKCMT], false),
  })[0].json;
  const pcbPrompt = pcbMixed.cure.body.messages.slice(-1)[0].content;
  check('S1 Panel Cure Build 1 mixed keeps LIVE K-B in prompt & strips K-W/K-RUL/K-CMT',
    pcbMixed.cure.trial_stripped === true &&
    pcbPrompt.includes('D1 vs C1') &&
    !pcbPrompt.includes('[CR1] D1: "I withdraw X."') &&
    !pcbPrompt.includes('RULING -- Premise 1') &&
    !pcbPrompt.includes('contested grades without a commitment') &&
    !pcbPrompt.includes('commitment 11'),
    pcbPrompt.slice(0, 400));

  // 1c. CRITICAL WRONG-IF TRAP: Mixed LIVE (cured) + TRIAL -> Normalize + FUM + Panel Cure Check with DEEP-CLONED inputs
  const curedLiveReply = {
    choices: [{ message: { content: 'RESPONSE: D1 vs C1 | STANDS\nSTATEMENT: D1 vs C1 | GROUND: [L1] Exodus 12:1 "test" | [L3] John 1:1 "In the beginning"\nRESPONSE: K-W D1 [CR1] | NOT HELD' } }],
    model: 'x-ai/grok-4',
    usage: { prompt_tokens: 100, completion_tokens: 50 },
  };
  const normMixed = runNodeCode(candWf, 'Panel Cure Normalize 1', {
    fromMap: true,
    input: [clone(curedLiveReply)],
    nodes: {
      'Panel Cure Build 1': [clone(pcbMixed)],
    },
  })[0].json;
  check('S1 Panel Cure Normalize 1 sets trial_stripped=true and FUM=null on mixed reply (even with spurious K-W NOT HELD)',
    normMixed.reply.ok === true && normMixed.reply.trial_stripped === true && !normMixed.fum);

  // Now Panel Cure Check reads CLONED Panel Payloads (where itemKW/itemKRUL/itemKCMT do NOT have trial_skipped!) + normMixed
  const pccNodes = (normOut, drv) => ({
    'Init Seats': { run_token: 'RT-A', cure_trial_resend: false, qualify_alternate: false },
    'Panel Payloads': {
      run_token: 'RT-A',
      bodies: [samplePayload],
      summary: [{ seat: 'x-ai/grok-4', api_model: 'x-ai/grok-4', drv: clone(drv) }],
    },
    'Panel Cure Normalize 1': [clone(normOut)],
    'Panel Cure Normalize 2': { __missing: true },
    'Panel Cure Normalize 3': { __missing: true },
    'Alt Cure Normalize': { __missing: true },
    'Close Enforcer Record': { __missing: true },
    'Judge Contradiction Record': { __missing: true },
    'Resolve Seats': { jlabel: {} },
  });
  const pccMixedCured = runNodeCode(candWf, 'Panel Cure Check', {
    fromMap: true,
    nodes: pccNodes(normMixed, [itemKB, itemKW, itemKRUL, itemKCMT]),
  })[0].json;
  const pccPayload = JSON.parse(pccMixedCured.bodies[0]).payload;
  const kwLogRow = pccMixedCured.enforcer_log.find(r => r.rule === 'K-W');
  check('S1 WRONG-IF TRAP: Panel Cure Check cloned TRIAL items never set silent or increment drv_uncured (drv_uncured=0)',
    pccPayload.drv_uncured === 0 &&
    pccMixedCured.alt_needed === false &&
    kwLogRow && kwLogRow.cure_status === 'UNCURED' &&
    String(kwLogRow.cure_reason).includes('skipped LLM cure under cure_trial_resend=false'),
    JSON.stringify({ drv_uncured: pccPayload.drv_uncured, kwLogRow }));

  // Verify mixed LIVE uncured + TRIAL gives drv_uncured === 1 (NOT 4!)
  const uncuredLiveReply = {
    choices: [{ message: { content: 'No valid response at all.' } }],
    model: 'x-ai/grok-4',
  };
  const normLiveUncured = runNodeCode(candWf, 'Panel Cure Normalize 1', {
    fromMap: true,
    input: [clone(uncuredLiveReply)],
    nodes: { 'Panel Cure Build 1': [clone(pcbMixed)] },
  })[0].json;
  const pccMixedUncured = runNodeCode(candWf, 'Panel Cure Check', {
    fromMap: true,
    nodes: pccNodes(normLiveUncured, [itemKB, itemKW, itemKRUL, itemKCMT]),
  })[0].json;
  check('S1 Mixed LIVE uncured + TRIAL keeps drv_uncured === 1 (TRIAL never inflates count)',
    JSON.parse(pccMixedUncured.bodies[0]).payload.drv_uncured === 1,
    'got=' + JSON.parse(pccMixedUncured.bodies[0]).payload.drv_uncured);

  // 1d. Alternate Cure Build & R2 Alternate Cure Build (Child stub parity via Main LIB!)
  const altNodes = (drv, isR2 = false, cureTrialResend = false) => ({
    'Init Seats': { run_token: 'RT-ALT', cure_trial_resend: cureTrialResend },
    [isR2 ? 'R2 Alternate Payloads' : 'Alternate Payloads']: [{
      ok: true,
      run_token: 'RT-ALT',
      body: samplePayload,
      drv: clone(drv),
      alt: { idx: 0, seat: 'alt-seat-1', pool_seat: 'alt-seat-1', fam: 'openrouter', api_model: 'openai/gpt-5', body: clone(sampleJudgeBody), posture: samplePosture },
    }],
  });

  for (const [label, buildNm, normNm, isR2] of [
    ['Alternate', 'Alternate Cure Build', 'Alternate Cure Normalize', false],
    ['R2 Alternate', 'R2 Alternate Cure Build', 'R2 Alternate Cure Normalize', true],
  ]) {
    const aSkip = runNodeCode(candWf, buildNm, { fromMap: true, nodes: altNodes([itemKW, itemKRUL], isR2, false) })[0].json;
    check(`S1 ${label} Cure Build skips TRIAL-only (trial_only_skip + trial_stripped)`,
      Boolean(aSkip.cure.skip) && aSkip.cure.trial_only_skip === true && aSkip.cure.trial_stripped === true &&
      aSkip.cure.items.every(x => x.trial_skipped === true));

    const aMixed = runNodeCode(candWf, buildNm, { fromMap: true, nodes: altNodes([itemKB, itemKW, itemKRUL], isR2, false) })[0].json;
    const aPrompt = aMixed.cure.body.messages.slice(-1)[0].content;
    check(`S1 ${label} Cure Build mixed prompt keeps LIVE K-B and strips TRIAL`,
      aMixed.cure.trial_stripped === true && aPrompt.includes('D1 vs C1') && !aPrompt.includes('I withdraw X.') && !aPrompt.includes('RULING -- Premise 1'));

    const aNorm = runNodeCode(candWf, normNm, {
      fromMap: true,
      input: [clone(curedLiveReply)],
      nodes: { [buildNm]: [clone(aMixed)] },
    })[0].json;
    check(`S1 ${label} Cure Normalize sets trial_stripped=true and fum=null on mixed reply`,
      aNorm.reply.trial_stripped === true && !aNorm.fum);
  }

  // Test Alternate Merge Seat & R2 Alternate Merge Seat with deep-cloned Alternate Payloads
  for (const [label, payNm, bldNm, nrmNm, msNm] of [
    ['Alternate', 'Alternate Payloads', 'Alternate Cure Build', 'Alternate Cure Normalize', 'Alternate Merge Seat'],
    ['R2 Alternate', 'R2 Alternate Payloads', 'R2 Alternate Cure Build', 'R2 Alternate Cure Normalize', 'R2 Alternate Merge Seat'],
  ]) {
    const isR2 = label.startsWith('R2');
    const aMixed = runNodeCode(candWf, bldNm, { fromMap: true, nodes: altNodes([itemKB, itemKW, itemKRUL], isR2, false) })[0].json;
    const aNorm = runNodeCode(candWf, nrmNm, { fromMap: true, input: [clone(curedLiveReply)], nodes: { [bldNm]: [clone(aMixed)] } })[0].json;
    const mergeOut = runNodeCode(candWf, msNm, {
      fromMap: true,
      input: [clone(aNorm)],
      nodes: {
        'Init Seats': { run_token: 'RT-ALT', cure_trial_resend: false },
        'Panel Cure Check': { bodies: [samplePayload, samplePayload], summary: [{ seat: 'removed', drv: [] }, { seat: 'x', drv: [] }], alt_needed: true, enforcer_log: [] },
        'Panel Build': { judges: [{ seat: 'alt-seat-1', body: sampleJudgeBody }] },
        'Alt Seated': isR2 ? { bodies: [samplePayload, samplePayload], drv_removed: [] } : { __missing: true },
        'Reserve Build': { __missing: true },
        'QR Merge': { __missing: true },
        [payNm]: [{
          ok: true, run_token: 'RT-ALT', body: samplePayload, drv: [clone(itemKB), clone(itemKW), clone(itemKRUL)],
          alt: { idx: 0, removed_seat: 'removed', seat: 'alt-seat-1', pool_seat: 'alt-seat-1', fam: 'openrouter', api_model: 'openai/gpt-5', posture: samplePosture },
        }],
        [nrmNm]: [clone(aNorm)],
        [isR2 ? 'R2 Alternate Build' : 'Alternate Build']: { skips: [] },
        'Send Back Record': { __missing: true },
        'Alt Send Back Record': { __missing: true },
        'Assume Check Record': { __missing: true },
        'Close Enforcer Record': { __missing: true },
        'Judge Contradiction Record': { __missing: true },
      },
    })[0].json;
    check(`S1 ${label} Merge Seat seats alternate (drv_uncured=0) on cured LIVE + stripped TRIAL`,
      mergeOut.alternates_seated.length === 1 &&
      mergeOut.enforcer_log.some(r => r.rule === 'K-W' && String(r.cure_reason).includes('skipped LLM cure')),
      JSON.stringify({ seated: mergeOut.alternates_seated, tried: mergeOut.alternates_tried }));
  }

  // 1e. Single-Judge Cure Build + Cure Normalize + Cure Check
  const mkSjNodes = (drv, cureTrialResend = false) => ({
    'Init Seats': { run_token: 'RT-SJ', cure_trial_resend: cureTrialResend, single_judge: 'openai/gpt-5' },
    'Accept Final': { acc: { seats: [{ seat: 'openai/gpt-5', placed: true, lines: samplePosture.lines }] } },
    'Build Independent Verdict': { run_token: 'RT-SJ', fam: 'openrouter', jidx: 5, judge_model: 'openai/gpt-5', verdictBody: clone(sampleJudgeBody) },
    'Verdict Normalizer': { choices: [{ message: { content: sampleAnswer } }] },
    'Extract Independent Verdict': {
      run_token: 'RT-SJ', judge_model: 'openai/gpt-5', jidx: 5,
      verdict_tag: 'DEFENDER WINS', defense_standing: 'STANDS', conceded_links: 0, challenge_standing: 'STANDS', challenger_conceded_links: 0,
      independent_verdict_raw: sampleAnswer,
      debate_rule_violations: clone(drv),
    },
  });
  const sjSkip = runNodeCode(candWf, 'Cure Build', {
    fromMap: true,
    input: [{ debate_rule_violations: clone([itemKW, itemKRUL]) }],
    nodes: mkSjNodes([itemKW, itemKRUL], false),
  })[0].json;
  check('S1 Single-Judge Cure Build skips on TRIAL-only',
    Boolean(sjSkip.cure.skip) && sjSkip.cure.trial_only_skip === true && sjSkip.cure.trial_stripped === true &&
    sjSkip.cure.items.every(x => x.trial_skipped === true));

  const sjMixed = runNodeCode(candWf, 'Cure Build', {
    fromMap: true,
    input: [{ debate_rule_violations: clone([itemKB, itemKW, itemKRUL]) }],
    nodes: mkSjNodes([itemKB, itemKW, itemKRUL], false),
  })[0].json;
  const sjPrompt = sjMixed.cure.body.messages.slice(-1)[0].content;
  check('S1 Single-Judge Cure Build mixed keeps LIVE K-B and strips K-W/K-RUL',
    sjMixed.cure.trial_stripped === true && sjPrompt.includes('D1 vs C1') && !sjPrompt.includes('I withdraw X.') && !sjPrompt.includes('commitment 11'));

  const sjNorm = runNodeCode(candWf, 'Cure Normalize', {
    fromMap: true,
    input: [clone(curedLiveReply)],
    nodes: { 'Cure Build': [clone(sjMixed)] },
  })[0].json;
  const sjCheck = runNodeCode(candWf, 'Cure Check', {
    fromMap: true,
    nodes: {
      ...mkSjNodes([itemKB, itemKW, itemKRUL], false),
      'Cure Normalize': [clone(sjNorm)],
      'SJ Re-ask Build': { __missing: true },
      'SJ Re-ask Pick': { __missing: true },
      'Close Enforcer Record': { __missing: true },
      'Judge Contradiction Record': { __missing: true },
    },
  })[0].json;
  check('S1 Single-Judge Cure Check sets drv_uncured=0 and NO SINGLE JUDGE SILENCE COUNT on mixed cured LIVE+TRIAL',
    sjCheck.drv_uncured === 0 && !String(sjCheck.independent_verdict_raw).includes('SINGLE JUDGE SILENCE COUNT') &&
    sjCheck.enforcer_log.some(r => r.rule === 'K-W' && String(r.cure_reason).includes('skipped LLM cure')));

  // 1f. Legacy override cure_trial_resend=true restores full TRIAL cure prompting
  const pcbLegacy = runNodeCode(candWf, 'Panel Cure Build 1', {
    fromMap: true,
    nodes: basePanelNodes([itemKB, itemKW, itemKRUL], true),
  })[0].json;
  const pcbLegacyPrompt = pcbLegacy.cure.body.messages.slice(-1)[0].content;
  check('S1 cure_trial_resend=true legacy override sends TRIAL K-W & K-RUL in Cure prompt',
    pcbLegacy.cure.trial_stripped === false && pcbLegacyPrompt.includes('K-W') && pcbLegacyPrompt.includes('RULING -- Premise 1'));

  // 1g. Real stored run replay (45417, 45270, 45137) for Cure + Panel Cure Needed?
  const log45417 = JSON.parse(readText('inputs/run_45417_enforcer_log.json'));
  const log45270 = JSON.parse(readText('candidate/rev43/fixtures/run_45270/enforcer_log.json'));
  const log45137 = JSON.parse(readText('inputs/run_45137/debate_enforcer_log.json'));

  const toDrv = (logArr) => {
    const bySeat = new Map();
    for (const r of logArr) {
      if (r.kind !== 'cure') continue;
      if (!bySeat.has(r.seat)) bySeat.set(r.seat, []);
      bySeat.get(r.seat).push({ rule: r.rule, side: 'DEFENDER', link: r.item, line: r.flagged_line });
    }
    return [...bySeat.entries()].map(([seat, drv]) => ({ seat, drv }));
  };
  const sum45417 = toDrv(log45417);
  const sum45270 = toDrv(log45270);
  const sum45137 = toDrv(log45137);
  const trialOnly45417 = sum45417.map(s => ({ ...s, drv: s.drv.filter(x => !['K-B', 'K-C', 'K-V', 'K-F', 'K-S3', 'K-G1', 'K-G3', 'K-G4', 'K-G6', 'K-G7', 'K-G8', 'K-N', 'K-S', 'K-SC', 'K-CON'].includes(x.rule)) })).filter(s => s.drv.length > 0);
  const evalBasePcn = (summary, cureTrialResend = false) => {
    const pcn = getNode(baseWf, 'Panel Cure Needed?');
    let expr = pcn.parameters.conditions.conditions[0].leftValue.replace(/^=\{\{\s*|\s*\}\}$/g, '');
    const $ = (nm) => {
      if (nm === 'Init Seats') return { first: () => ({ json: { cure_trial_resend: cureTrialResend } }) };
      throw new Error('Unexpected $(' + nm + ')');
    };
    return !!vm.runInNewContext(expr, { $, $json: { summary } });
  };
  check('S1 Replay 45417 K-W/K-CMT/TRIAL subset: Rev 44 Panel Cure Needed? was true, Rev 45 is false (cure_trial_resend=true stays true)',
    evalBasePcn(trialOnly45417, false) === true &&
    evalPanelCureNeeded(trialOnly45417, false) === false &&
    evalPanelCureNeeded(trialOnly45417, true) === true);
  check('S1 Replay 45270 stored cure summary keeps LIVE K-S3 -> Panel Cure Needed? = true',
    evalPanelCureNeeded(sum45270, false) === true);
  const kwCmt45137 = sum45137.map(s => ({ ...s, drv: s.drv.filter(x => !['K-B', 'K-C', 'K-V', 'K-F', 'K-S3', 'K-G1', 'K-G3', 'K-G4', 'K-G6', 'K-G7', 'K-G8', 'K-N', 'K-S', 'K-SC', 'K-CON'].includes(x.rule)) })).filter(s => s.drv.length > 0);
  check('S1 Replay 45137 K-CMT/TRIAL subset: Rev 44 Panel Cure Needed? was true, Rev 45 is false',
    evalBasePcn(kwCmt45137, false) === true && evalPanelCureNeeded(kwCmt45137, false) === false);

  // Build real Run 45270 seat 0 cure call -> strips K-W/K-CMT/K-SU/K-RUL, keeps K-S3!
  const r45270Drv = sum45270[0].drv;
  const pcb45270 = runNodeCode(candWf, 'Panel Cure Build 1', {
    fromMap: true,
    nodes: basePanelNodes(r45270Drv, false),
  })[0].json;
  const p45270Prompt = pcb45270.cure.body.messages.slice(-1)[0].content;
  const p45270Flagged = (p45270Prompt.split('FLAGGED ITEMS:')[1] || '').split('\n\nANSWER FORM')[0];
  check('S1 Replay 45270 Panel Cure Build 1 FLAGGED ITEMS keeps K-S3 and strips K-W/K-RUL/K-SU/K-CMTL/K-CMT',
    pcb45270.cure.trial_stripped === true &&
    p45270Flagged.includes('K-S3') &&
    !p45270Flagged.includes('K-W ') &&
    !p45270Flagged.includes('K-RUL ') &&
    !p45270Flagged.includes('K-SU ') &&
    !p45270Flagged.includes('K-CMTL ') &&
    !p45270Flagged.includes('K-CMT '),
    p45270Flagged.slice(0, 400));
}

// ============================================================================
// SUITE 2: Close Enforcer Build Preserved vs Live Rev 44 (Trim B Excluded in v2)
// ============================================================================
console.log('=== Suite 2: Close Enforcer Build Parity (Trim B Excluded) & Downstream Checks ===');
{
  const f45417 = JSON.parse(readText('inputs/run_45417_result.json'));
  const r45417 = Array.isArray(f45417) ? f45417[0] : f45417;
  const rounds45417 = {
    cr1: r45417.claude_r1, cr2: r45417.claude_r2, cr3: r45417.engine_r3, cr4: r45417.defender_r4,
    gr1: r45417.engine_r1, gr2: r45417.engine_r2, dr3: r45417.challenger_r3, dr4: r45417.challenger_r4,
    synthesis: r45417.synthesis,
  };

  // 2a. Positive assertion: Close Enforcer Build is byte-identical to live Rev 44 (4b6f15e3) and active by default
  check('S2 Close Enforcer Build byte-identical to live Rev 44 (4b6f15e3, Trim B excluded)',
    getNodeCode(candWf, 'Close Enforcer Build') === getNodeCode(baseWf, 'Close Enforcer Build'));

  const mkCebNodes = (emptyRounds = false) => ({
    'Init Seats': { run_token: 'RT-V2' },
    'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner', max_tokens: 16000 } },
    'Regrade Load': { __missing: true },
    'Final Output': emptyRounds ? { cr1: '', cr2: '', cr3: '', cr4: '', gr1: '', gr2: '', dr3: '', dr4: '' } : clone(rounds45417),
  });
  const cebActive = runNodeCode(candWf, 'Close Enforcer Build', { nodes: mkCebNodes(false) });
  check('S2 Close Enforcer Build does NOT force cec_skip=true and builds LLM calls on stored Run 45417',
    Array.isArray(cebActive) && cebActive.length >= 1 &&
    cebActive[0].json.cec_skip === false && Boolean(cebActive[0].json.body),
    JSON.stringify((cebActive[0] || {}).json || {}));

  const cebNoRounds = runNodeCode(candWf, 'Close Enforcer Build', { nodes: mkCebNodes(true) })[0].json;
  check('S2 Close Enforcer Build native missing-rounds guard still skips cleanly',
    cebNoRounds.cec_skip === true && String(cebNoRounds.why || '') === 'no closing round' &&
    cebNoRounds.run_token === 'RT-V2',
    JSON.stringify(cebNoRounds));

  // 2b. Verify Close Enforcer Record + Judge Contradiction Build/Record remain untouched & downstream nodes run without nulls
  const cerOut = runNodeCode(candWf, 'Close Enforcer Record', {
    nodes: { 'Close Enforcer Build': [clone(cebNoRounds)] },
    input: [clone(cebNoRounds)],
  })[0].json;
  check('S2 Close Enforcer Record L44 returns non-null cec & SKIPPED cec_log on missing rounds',
    cerOut.cec && cerOut.cec.skipped === true &&
    Array.isArray(cerOut.cec.confirmed) && cerOut.cec.confirmed.length === 0 &&
    Array.isArray(cerOut.cec_log) && cerOut.cec_log.length === 1 && cerOut.cec_log[0].item === 'SKIPPED',
    JSON.stringify(cerOut));

  // Downstream Alternate Merge 1 -> Pass Accumulate -> Alternate Merge -> Build Independent Verdict run with zero nulls on cerOut
  const emptyAmState = { bodies: [], summary: [], alternates_seated: [], drv_removed: [], alternates_tried: [], enforcer_log: [] };
  const am1Out = runNodeCode(candWf, 'Alternate Merge 1', {
    fromMap: true,
    input: [clone(emptyAmState)],
    nodes: {
      'Init Seats': { run_token: 'RT-TRIMB' },
      'Resolve Seats': { jlabel: {} },
      'Alternate Merge Seat': clone(emptyAmState),
      'Alt Seated': clone(emptyAmState),
      'Panel Cure Check': { ...emptyAmState, alt_needed: false },
      'Close Enforcer Record': clone(cerOut),
      'Judge Contradiction Record': { __missing: true },
      'Assume Check Record': { __missing: true },
      'Send Back Record': { __missing: true },
      'Alt Send Back Record': { __missing: true },
      'Alt Judge Enforcer Record': { __missing: true },
      'Gate Record': { __missing: true },
      'Alt Gate Record': { __missing: true },
      'Alt Reread Record': { __missing: true },
      'Alternate Merge': { __missing: true },
      'Panel Build': { judges: [] },
      'Cited Verses': { __missing: true },
      'Quote Report': { __missing: true },
      'QR Merge': { __missing: true },
    },
  })[0].json;
  const paOut = runNodeCode(candWf, 'Pass Accumulate', {
    input: [clone(emptyAmState)],
    nodes: {
      'Second Alternate?': { __a379: {}, a2r: { seats: [], free: [] }, bodies: [] },
      'Resolve Seats': { alternates: [] },
      'Alternate Merge 1': clone(am1Out),
      'Close Enforcer Record': clone(cerOut),
      'Judge Contradiction Record': { __missing: true },
      'Assume Check Record': { __missing: true },
    },
  })[0].json;
  const amFinalOut = runNodeCode(candWf, 'Alternate Merge', {
    fromMap: false,
    input: [clone(paOut)],
    nodes: {
      'Pass Accumulate': clone(paOut),
      'Alternate Merge 1': clone(am1Out),
      'Second Alternate?': { __missing: true },
      'Build Save Body': { __missing: true },
      'Close Enforcer Record': clone(cerOut),
      'Judge Contradiction Record': { __missing: true },
      'Assume Check Record': { __missing: true },
    },
  })[0].json;
  check('S2 Alternate Merge 1 -> Pass Accumulate -> Alternate Merge consumes skipped Close Enforcer Record with zero nulls & preserves SKIPPED log row',
    Array.isArray(am1Out.enforcer_log) &&
    Array.isArray(paOut.enforcer_log) &&
    Array.isArray(amFinalOut.enforcer_log) && amFinalOut.enforcer_log.some(r => r.rule === 'E-CLOSECON' && r.item === 'SKIPPED'),
    JSON.stringify(amFinalOut.enforcer_log));

  const bivOut = (await runNodeCodeAsync(candWf, 'Build Independent Verdict', {
    input: [{
      run_token: 'RT-TRIMB', fam: 'openrouter', jidx: 5, judge_model: 'sol/sol62',
      topic: r45417.topic, synthesis: r45417.synthesis,
      ...rounds45417,
    }],
    nodes: {
      'Init Seats': { run_token: 'RT-TRIMB', single_judge: 'sol62', defender: { profile: 'oracle' }, challenger: { profile: 'plain' }, dpos: 'D', cpos: 'C', panel_order: ['qwen4max', 'sol62', 'neon'] },
      'Init with Guards': { dsys: 'sys', csys: 'csys', fref: 'fref', lab: { D: 'D', C: 'C' }, posline: 'pos', d_served: [], c_served: [], rc_labels: [], gl: [] },
      'Fetch Models': [{ seat: 'sol62', provider: 'openrouter', api_model: 'sol/sol62', max_tokens: 16000 }],
      'Resolve Seats': { deepseek: { api_model: 'deepseek/deepseek-chat', max_tokens: 8000 }, judge: { api_model: 'sol/sol62', fam: 'openrouter', jidx: 5, max_tokens: 16000 }, jlabel: {} },
      'Accept Final': { acc: { seats: [{ seat: 'sol62', placed: true, exchange: [{ role: 'user', content: 'p' }, { role: 'assistant', content: 'I ACCEPT THIS POSTURE.' }] }] } },
      'Lazy Accept SJ Merge': { __missing: true },
      'Anticheat Record': { __missing: true },
      'Close Enforcer Record': clone(cerOut),
      'Final Output': clone(rounds45417),
      'Build Synthesis': { synthesis: r45417.synthesis },
      'Regrade Row': { __missing: true },
      'Quote Report': { checked: 10, matches: 10, not_checked: 0, mismatches: 0, items: [] },
    },
  }))[0].json;
  check('S2 Build Independent Verdict executes cleanly under Close Enforcer skip with non-null verdictBody',
    bivOut && bivOut.verdictBody && (Array.isArray(bivOut.verdictBody.messages) || Array.isArray(bivOut.verdictBody.contents)));

  const jcbOut = runNodeCode(candWf, 'Judge Contradiction Build', {
    nodes: {
      'Init Seats': { run_token: 'RT-V2', regrade: true },
      'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner', max_tokens: 16000 } },
      'Regrade Load': { __missing: true },
      'Final Output': clone(rounds45417),
      'Close Enforcer Record': clone(cerOut),
      'Panel Build': { judges: [] },
      'Panel Payloads': { __missing: true },
      'Judge Enforcer Build': { __missing: true },
      'Send Back Build': { __missing: true },
      'Send Back Record': { __missing: true },
      'Alt Send Back Record': { __missing: true },
      'R2 Alt Send Back Record': { __missing: true },
      'Panel Cure Check': { __missing: true },
      'Alt Seated': { __missing: true },
      'R2 Alt Seated': { __missing: true },
    },
  })[0].json;
  check('S2 Judge Contradiction Build executes cleanly alongside active Close Enforcer',
    jcbOut && (jcbOut.cec_skip === true || jcbOut.cec_skip === false));

  // 2d. Verify Judge Contradiction Build & Record untouched
  check('S2 Judge Contradiction Build bytecode 100% identical to Rev 44',
    getNodeCode(candWf, 'Judge Contradiction Build') === getNodeCode(baseWf, 'Judge Contradiction Build'));
  check('S2 Judge Contradiction Record bytecode 100% identical to Rev 44',
    getNodeCode(candWf, 'Judge Contradiction Record') === getNodeCode(baseWf, 'Judge Contradiction Record'));
}

// ============================================================================
// SUITE 3: REV45-TRIM-C (All 7 *B Build Nodes Symmetric LAYB Suppression)
// ============================================================================
console.log('=== Suite 3: Trim C (All 7 *B Build Nodes Symmetric LAY Gate) ===');
{
  // Clear round text with a synthetic [L4] sentence lacking lower layers (triggers LAY.check, clean on BAR)
  const layOnlyText = 'LINK 1: Therefore [L4] Israel keeps the covenant forever without condition.';
  const cleanText = 'LINK 1: Matthew 1:1 "The book" -- [L1] Matthew 1:1 "The book of the generation of Jesus Christ".';
  const barText = 'LINK 1: Genesis 1:1.\nANSWER: It does not say how he was born.';
  const pressWithText = 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: claim\nASSUMES: X\nPRESSED WITH: Matthew 1:18 "found with child" -- MEANS: prior state';

  const makeBBuildNodes = ({ roundKey, layResend = false, plyResend = false, raw, prevRounds = {} }) => {
    const extractMap = { C1B: 'C1 Extract', D2B: 'D2 Extract', C2B: 'C2 Extract', D3B: 'D3 Extract', C3B: 'C3G Extract', D4B: 'D4 Extract', C4B: 'C4G Extract' };
    const buildMap = { C1B: 'C1 Build', D2B: 'D2 Build', C2B: 'C2 Build', D3B: 'D3 Build', C3B: 'C3 Build', D4B: 'D4 Build', C4B: 'C4 Build' };
    const prevNodeMap = { CR1: 'D1 Extract', DR1: 'C1B Extract', CR2: 'D2B Extract', DR2: 'C2B Extract', CR3: 'D3B Extract', DR3: 'C3B Extract', CR4: 'D4B Extract' };
    const n = {
      'Init Seats': { run_token: 'RT-C', layb_resend: layResend, ply_resend: plyResend, defender: { profile: 'oracle' }, challenger: { profile: 'plain' } },
      [extractMap[roundKey]]: { run_token: 'RT-C', raw, msg_id: 'm1' },
      [buildMap[roundKey]]: { run_token: 'RT-C', call: { fam: 'openrouter', body: { model: 'm', messages: [{ role: 'user', content: 'round prompt' }] } } },
      'C3G Build': { __missing: true },
      'C4G Build': { __missing: true },
    };
    for (const [rk, ndNm] of Object.entries(prevNodeMap)) {
      n[ndNm] = prevRounds[rk] !== undefined ? { raw: prevRounds[rk] } : { __missing: true };
    }
    return n;
  };

  for (const [nodeName, rk] of [
    ['C1B Build', 'C1B'], ['D2B Build', 'D2B'], ['C2B Build', 'C2B'],
    ['D3B Build', 'D3B'], ['C3B Build', 'C3B'], ['D4B Build', 'D4B'], ['C4B Build', 'C4B'],
  ]) {
    // 3a. LAY-only triggers resend=true when layb_resend=true, and resend=false (keeping lay_check!) when layb_resend=false
    const offOut = runNodeCode(candWf, nodeName, {
      nodes: makeBBuildNodes({ roundKey: rk, layResend: false, raw: layOnlyText }),
    })[0].json;
    const onOut = runNodeCode(candWf, nodeName, {
      nodes: makeBBuildNodes({ roundKey: rk, layResend: true, raw: layOnlyText }),
    })[0].json;

    const hasLayItems = offOut.lay_check && Array.isArray(offOut.lay_check.items) && offOut.lay_check.items.length > 0;
    check(`S3 ${nodeName} LAY-only: telemetry preserved & resend=false when layb_resend=false`,
      hasLayItems && offOut.resend === false && String(offOut.why).includes('layb_resend=false'),
      JSON.stringify({ resend: offOut.resend, why: offOut.why, items: offOut.lay_check && offOut.lay_check.items.length }));
    check(`S3 ${nodeName} LAY-only: resend=true when layb_resend=true`,
      onOut.resend === true,
      JSON.stringify({ resend: onOut.resend, why: onOut.why }));

    // 3b. BAR failure STILL resends even with layb_resend=false
    const barOut = runNodeCode(candWf, nodeName, {
      nodes: makeBBuildNodes({ roundKey: rk, layResend: false, raw: barText }),
    })[0].json;
    check(`S3 ${nodeName} BAR move STILL resends when layb_resend=false`,
      barOut.resend === true && barOut.bar_check && !barOut.bar_check.pass,
      JSON.stringify({ resend: barOut.resend, pass: barOut.bar_check && barOut.bar_check.pass }));
  }

  // 3c. C2B PIN violation & D4B ASK 628 missing ANSWER STILL resend when layb_resend=false
  const c2bPinOut = runNodeCode(candWf, 'C2B Build', {
    nodes: makeBBuildNodes({ roundKey: 'C2B', layResend: false, raw: 'PROVEN IN [DR1] Matthew 9:9 without quoting it here.' }),
  })[0].json;
  check('S3 C2B Build PIN violation STILL resends when layb_resend=false',
    c2bPinOut.resend === true && Array.isArray(c2bPinOut.pin_check) && c2bPinOut.pin_check.length > 0);

  const d4bPressOut = runNodeCode(candWf, 'D4B Build', {
    nodes: makeBBuildNodes({
      roundKey: 'D4B', layResend: false, raw: cleanText,
      prevRounds: { DR1: '', DR2: pressWithText, DR3: '' },
    }),
  })[0].json;
  check('S3 D4B Build PRESS LIST missing ANSWER STILL resends when layb_resend=false',
    d4bPressOut.resend === true && Array.isArray(d4bPressOut.press_open) && d4bPressOut.press_open.length > 0,
    JSON.stringify({ resend: d4bPressOut.resend, press_open: d4bPressOut.press_open }));

  // 3d. Stored Run 45270 rounds replay across C1B..C4B: 0 pkgLAYB-only resends under layb_resend=false
  const r45270 = {
    CR1: readText('inputs/run_45270/D1_engine_r1.txt'),
    DR1: readText('inputs/run_45270/C1_claude_r1.txt'),
    CR2: readText('inputs/run_45270/D2_engine_r2.txt'),
    DR2: readText('inputs/run_45270/C2_claude_r2.txt'),
    CR3: readText('inputs/run_45270/D3_engine_r3.txt'),
    DR3: readText('inputs/run_45270/C3_challenger_r3.txt'),
    CR4: readText('inputs/run_45270/D4_defender_r4.txt'),
    DR4: readText('inputs/run_45270/C4_challenger_r4.txt'),
  };
  let baseLayOnlyResends = 0, candLayOnlyResends = 0;
  for (const [nodeName, rk, cur] of [
    ['C1B Build', 'C1B', 'DR1'], ['D2B Build', 'D2B', 'CR2'], ['C2B Build', 'C2B', 'DR2'],
    ['D3B Build', 'D3B', 'CR3'], ['C3B Build', 'C3B', 'DR3'], ['D4B Build', 'D4B', 'CR4'], ['C4B Build', 'C4B', 'DR4'],
  ]) {
    const prev = {};
    for (const k of ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4']) {
      if (k === cur) break;
      prev[k] = r45270[k];
    }
    const bRes = runNodeCode(baseWf, nodeName, { nodes: makeBBuildNodes({ roundKey: rk, raw: r45270[cur], prevRounds: prev }) })[0].json;
    const cRes = runNodeCode(candWf, nodeName, { nodes: makeBBuildNodes({ roundKey: rk, layResend: false, raw: r45270[cur], prevRounds: prev }) })[0].json;
    if (bRes.resend && bRes.bar_check && bRes.bar_check.pass && !(bRes.pin_check || []).length && !(bRes.press_open || []).length) baseLayOnlyResends++;
    if (cRes.resend && cRes.bar_check && cRes.bar_check.pass && !(cRes.pin_check || []).length && !(cRes.press_open || []).length) candLayOnlyResends++;
  }
  check('S3 Replay Run 45270 eliminates all pkgLAYB-only resends across C1B..C4B',
    candLayOnlyResends === 0,
    `baseLayOnlyResends=${baseLayOnlyResends}, candLayOnlyResends=${candLayOnlyResends}`);
}

// ============================================================================
// SUITE 4: REV45-TRIM-D (d1 K-W/K-CMT + d2 E-ASSUME Advisory & §27 Checks)
// ============================================================================
console.log('=== Suite 4: Trim D (d1 K-W/K-CMT, d2 E-ASSUME, pkgNSG, §27 Save Checks) ===');
{
  // 4a. LIB[514] exact delta check vs Rev 44
  const getEnfStatusMap = (parts) => vm.runInNewContext(`${parts.lines.slice(513, 515).join('\n')}\nENF_STATUS;`);
  const bEnf = getEnfStatusMap(baseParts);
  const cEnf = getEnfStatusMap(candParts);
  const changedRules = Object.keys(bEnf).filter(k => bEnf[k] !== cEnf[k]).sort();
  check('S4 LIB[514] ENF_STATUS only changes K-CMT and K-W from LIVE to TRIAL',
    JSON.stringify(changedRules) === '["K-CMT","K-W"]' && cEnf['K-W'] === 'TRIAL' && cEnf['K-CMT'] === 'TRIAL' && cEnf['K-S3'] === 'LIVE',
    JSON.stringify({ changedRules, KW: cEnf['K-W'], KCMT: cEnf['K-CMT'], KS3: cEnf['K-S3'] }));

  // 4b. LIB[2215/2237/2244] text updated from LIVE to TRIAL
  for (const li of [2215, 2237, 2244]) {
    check(`S4 LIB[${li}] uses TRIAL rule text and no 'LIVE rule:'`,
      candParts.lines[li].includes('TRIAL rule:') && !candParts.lines[li].includes('LIVE rule:'));
  }

  // 4c. Enforcer Build, Alt Judge Enforcer Build, R2 Alt Judge Enforcer Build on stored 45417 & 45270 logs
  const log45417 = JSON.parse(readText('inputs/run_45417_enforcer_log.json'));
  const log45270 = JSON.parse(readText('candidate/rev43/fixtures/run_45270/enforcer_log.json'));
  const kwOnly45417 = log45417.filter(r => r.kind === 'cure' && r.rule === 'K-W').map(r => ({ ...r, seat_role: 'panel' }));
  const kwAlt45417 = kwOnly45417.map(r => ({ ...r, seat_role: 'alternate' }));
  const kwPlusKs3_45270 = log45270.filter(r => r.kind === 'cure' && (r.rule === 'K-W' || r.rule === 'K-S3')).map(r => ({ ...r, seat_role: 'panel' }));
  const altKwPlusKs3_45270 = kwPlusKs3_45270.map(r => ({ ...r, seat_role: 'alternate' }));

  const eb45417 = runNodeCode(candWf, 'Enforcer Build', {
    nodes: {
      'Init Seats': { run_token: 'RT-D1' },
      'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner', max_tokens: 16000 }, jlabel: {} },
      'Panel Cure Check': { bodies: [], enforcer_log: kwOnly45417 },
      'Panel Cure Normalize 1': { __missing: true },
      'Panel Cure Normalize 2': { __missing: true },
      'Panel Cure Normalize 3': { __missing: true },
      'Panel Payloads': { __missing: true },
      'Alt Seated': { __missing: true },
      'R2 Alt Seated': { __missing: true },
    },
  })[0].json;
  check('S4 Replay 45417 Enforcer Build skips when only K-W cure rows exist (0 paid LLM calls)',
    eb45417.enf_skip === true && eb45417.why === 'no K-S3 item was asked (K-W is TRIAL)',
    JSON.stringify(eb45417));

  const eb45270 = runNodeCode(candWf, 'Enforcer Build', {
    nodes: {
      'Init Seats': { run_token: 'RT-D1' },
      'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner', max_tokens: 16000 }, jlabel: {} },
      'Panel Cure Check': { bodies: [], enforcer_log: kwPlusKs3_45270 },
      'Panel Cure Normalize 1': { __missing: true },
      'Panel Cure Normalize 2': { __missing: true },
      'Panel Cure Normalize 3': { __missing: true },
      'Panel Payloads': { __missing: true },
      'Alt Seated': { __missing: true },
      'R2 Alt Seated': { __missing: true },
    },
  })[0].json;
  check('S4 Replay 45270 Enforcer Build filters OUT K-W and keeps ONLY K-S3 rows',
    eb45270.enf_skip === false && eb45270.ids.length > 0 && eb45270.ids.every(x => x.rule === 'K-S3'),
    JSON.stringify((eb45270.ids || []).slice(0, 5)));

  for (const [label, nodeNm, seatedNm, msNm] of [
    ['Alt', 'Alt Judge Enforcer Build', 'Alt Seated', 'Alternate Merge Seat'],
    ['R2 Alt', 'R2 Alt Judge Enforcer Build', 'R2 Alt Seated', 'R2 Alternate Merge Seat'],
  ]) {
    const isR2 = label.startsWith('R2');
    const normNm = isR2 ? 'R2 Alternate Cure Normalize' : 'Alternate Cure Normalize';
    const jeKwOnly = runNodeCode(candWf, nodeNm, {
      fromMap: true,
      input: [{ bodies: [], alt_seats: [] }],
      nodes: {
        'Init Seats': { run_token: 'RT-D1' },
        'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner', max_tokens: 16000 }, jlabel: {} },
        'Panel Build': { judges: [] },
        'Panel Cure Check': { enforcer_log: [], bodies: [] },
        'Panel Payloads': { __missing: true },
        'Panel Cure Normalize 1': { __missing: true },
        'Panel Cure Normalize 2': { __missing: true },
        'Panel Cure Normalize 3': { __missing: true },
        'Close Enforcer Record': { __missing: true },
        'Judge Contradiction Record': { __missing: true },
        [seatedNm]: { bodies: [], cr1: '', cr2: '', cr3: '', cr4: '', gr1: '', gr2: '', dr3: '', dr4: '', synthesis: '' },
        [msNm]: { enforcer_log: kwAlt45417 },
        [normNm]: { __missing: true },
      },
    })[0].json;
    check(`S4 ${label} Judge Enforcer Build skips on K-W-only alternate cure logs`,
      jeKwOnly.je_skip === true,
      JSON.stringify(jeKwOnly));

    const jeKs3 = runNodeCode(candWf, nodeNm, {
      fromMap: true,
      input: [{ bodies: [], alt_seats: [] }],
      nodes: {
        'Init Seats': { run_token: 'RT-D1' },
        'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner', max_tokens: 16000 }, jlabel: {} },
        'Panel Build': { judges: [] },
        'Panel Cure Check': { enforcer_log: [], bodies: [] },
        'Panel Payloads': { __missing: true },
        'Panel Cure Normalize 1': { __missing: true },
        'Panel Cure Normalize 2': { __missing: true },
        'Panel Cure Normalize 3': { __missing: true },
        'Close Enforcer Record': { __missing: true },
        'Judge Contradiction Record': { __missing: true },
        [seatedNm]: { bodies: [], cr1: '', cr2: '', cr3: '', cr4: '', gr1: '', gr2: '', dr3: '', dr4: '', synthesis: '' },
        [msNm]: { enforcer_log: altKwPlusKs3_45270 },
        [normNm]: { __missing: true },
      },
    })[0].json;
    check(`S4 ${label} Judge Enforcer Build keeps K-S3 and filters OUT K-W`,
      jeKs3.je_skip === false && jeKs3.ids.length > 0 && jeKs3.ids.every(x => x.rule === 'K-S3'),
      JSON.stringify(jeKs3.ids && jeKs3.ids.slice(0, 3)));
  }

  // 4d. d2 E-ASSUME: Assume Check Record keeps acx.facts (both_not_stated) & logs ITEM (TRIAL)
  const acxJudgeRaw = 'CONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\nPremise 1 SPARED';
  const acxBodyPayload = JSON.stringify({
    payload: {
      judge_seat: 'x-ai/grok-4', verdict_tag: 'DEFENDER WINS',
      defense_standing: 'STANDS', conceded_links: 0, challenge_standing: 'STANDS', challenger_conceded_links: 0,
      verdict_raw: acxJudgeRaw, drv_uncured: 0,
    },
  });
  const acrNodes = (assumeEnforce = false) => ({
    'Init Seats': { run_token: 'RT-D2', assume_enforce: assumeEnforce },
    'Judge Contradiction Record': { run_token: 'RT-D2', jcc: { skipped: true }, jcc_log: [] },
    'Assume Check Build': {
      run_token: 'RT-D2', model: 'deepseek/deepseek-reasoner', acx_skip: false,
      body: { messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'EVERY VERSE THE DEFENDER QUOTED' }] },
      prem: [{ side: 'DEFENDER', n: 1, link: 1, r2: false, assumes: 'Joseph of Judah', quotes: ['Matthew 1:1'], case_quotes: ['Matthew 1:1'] }],
      presses: [],
    },
    'Panel Payloads': { bodies: [acxBodyPayload], summary: [{ seat: 'x-ai/grok-4' }] },
    'Extract Independent Verdict': { __missing: true },
  });
  const acxInputReply = {
    choices: [{ message: { content: 'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph of Judah" -- NOT STATED -- No verse quoted states Joseph of Judah.' } }],
  };
  const acrDefault = runNodeCode(candWf, 'Assume Check Record', { input: [clone(acxInputReply)], nodes: acrNodes(false) })[0].json;
  const acrItemRow = acrDefault.acx_log.find(r => r.seat === 'x-ai/grok-4');
  check('S4 Assume Check Record keeps acx.facts.both_not_stated=true and logs ITEM (TRIAL)',
    acrDefault.acx.m524 === true &&
    acrDefault.acx.facts[0].both_not_stated === true &&
    acrItemRow && String(acrItemRow.cure_reason).startsWith('ITEM (TRIAL) --') &&
    String(acrItemRow.cure_reason).includes('RECORD-ONLY TRIAL (pkgACX, Rev 45 Trim D2)'),
    JSON.stringify(acrItemRow));

  // Verify pkgNSG / pkgBNS / pkgBKC STILL read acx.facts (both_not_stated) cleanly!
  const sendBackBuildB7Check = (assumeEnf) => {
    const b7Src = candParts.lines[2946];
    const fn = new Function('$', b7Src + '\nreturn __b7R({b7:{side:"DEFENDER",n:1,verses:"Matthew 1:18",refs:["Matthew 1:18"],entry:"X"}});');
    return fn((nm) => nm === 'Assume Check Record' ? { isExecuted: true, first: () => ({ json: acrDefault }) } : {});
  };
  check('S4 pkgNSG (__b7R) STILL locks premise 1 via Assume Check Record acx.facts.both_not_stated',
    sendBackBuildB7Check(false).includes('locked in the count by E-ASSUME (BOTH NOT STATED, pkgNSG)'));

  const bkcResult = (() => {
    const src = candParts.lines[461].split(' function kunxLines')[0];
    const acxBkc = { acx: { facts: [{ both_not_stated: true, side: 'DEFENDER', n: 1, fact: 'Joseph ancestor house David' }] } };
    const fn = new Function('$', src + '\nreturn bkcKeep2024("DEFENDER",1,[{seg:"ASSUMES: Joseph ancestor house David"}],{asm:true,a:"ASSUMES"});');
    return fn((nm) => nm === 'Assume Check Record' ? { isExecuted: true, first: () => ({ json: acxBkc }) } : {});
  })();
  check('S4 pkgBKC STILL exempts ASSUMES K-UNX when Assume Check Record holds both_not_stated',
    bkcResult === null);

  // 4e. Send Back Build does NOT inject E-ASSUME when assume_enforce=false (default)
  const d2JudgeBody = { model: 'x-ai/grok-4', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n[CR1]\nTest CR1\n\n[DR1]\nTest DR1' }] };
  const sbCommonMissing = {
    'Cited Verses': { __missing: true }, 'L2 Words': { __missing: true }, 'L2 Lexicon': { __missing: true },
    'Enforcer Record': { __missing: true }, 'Judge Enforcer Build': { __missing: true }, 'Judge Enforcer Record': { __missing: true },
    'L2 Count Plan': { __missing: true }, 'QR Merge': { __missing: true }, 'Alt Seated': { __missing: true }, 'R2 Alt Seated': { __missing: true },
    'Panel Cure Normalize 1': { __missing: true }, 'Panel Cure Normalize 2': { __missing: true }, 'Panel Cure Normalize 3': { __missing: true },
  };
  const sbbNodes = (assumeEnf = false) => ({
    ...sbCommonMissing,
    'Init Seats': { run_token: 'RT-D2', assume_enforce: assumeEnf },
    'Resolve Seats': { enforcer: { api_model: 'deepseek/deepseek-reasoner' } },
    'Judge Enforcer Record': { dis: [], bodies: [acxBodyPayload] },
    'Alt Judge Enforcer Record': { __missing: true },
    'R2 Alt Judge Enforcer Record': { __missing: true },
    'Panel Cure Check': { bodies: [acxBodyPayload] },
    'Panel Payloads': { bodies: [acxBodyPayload] },
    'Panel Build': { judges: [{ seat: 'x-ai/grok-4', fam: 'openrouter', api_model: 'x-ai/grok-4', body: clone(d2JudgeBody) }] },
    'Reserve Build': { __missing: true },
    'Close Enforcer Record': { cec: { confirmed: [], reversed: [] } },
    'Judge Contradiction Record': { jcc: { confirmed: [] } },
    'Assume Check Record': acrDefault,
  });
  const panelDisRow = {
    seat: 'x-ai/grok-4', seat_role: 'panel', rule: 'E-ANS', item: 'ANSWER CHECK Luke 1:35',
    flagged_line: 'Premise 1 SPARED', response_line: 'Premise 1 SPARED',
    cure_reason: 'ENFORCER DISAGREE: synthetic panel violation',
  };
  const sbbOff = runNodeCode(candWf, 'Send Back Build', { fromMap: true, input: [{ bodies: [acxBodyPayload], alt_needed: false }], nodes: sbbNodes(false) })[0].json;
  const sbbWithDisOff = runNodeCode(candWf, 'Send Back Build', { fromMap: true, input: [{ bodies: [acxBodyPayload], alt_needed: false, enf428_rows: [panelDisRow] }], nodes: sbbNodes(false) })[0].json;
  const sbbOn = runNodeCode(candWf, 'Send Back Build', { fromMap: true, input: [{ bodies: [acxBodyPayload], alt_needed: false, enf428_rows: [panelDisRow] }], nodes: sbbNodes(true) })[0].json;
  check('S4 Send Back Build skips E-ASSUME-only run when assume_enforce=false',
    sbbOff.sb_skip === true && String(sbbOff.sb_why).includes('no enforcer reported a violation'),
    JSON.stringify(sbbOff));
  check('S4 Send Back Build omits E-ASSUME alongside E-ANS when assume_enforce=false',
    !sbbWithDisOff.sb_skip && Array.isArray(sbbWithDisOff.items) &&
    sbbWithDisOff.items.some(i => i.rule === 'E-ANS') && !sbbWithDisOff.items.some(i => i.rule === 'E-ASSUME'),
    JSON.stringify({ sb_skip: sbbWithDisOff.sb_skip, rules: (sbbWithDisOff.items || []).map(x => x.rule) }));
  check('S4 assume_enforce=true opt-in restores E-ASSUME Send Back injection (Tier 0 + ENFORCED label)',
    !sbbOn.sb_skip && Array.isArray(sbbOn.items) && sbbOn.items[0] && sbbOn.items[0].rule === 'E-ASSUME' &&
    sbbOn.items.some(i => i.rule === 'E-ANS') && String(sbbOn.msg).includes('(E-ASSUME, ENFORCED, pkgACX)'),
    JSON.stringify({ sb_skip: sbbOn.sb_skip, rules: (sbbOn.items || []).map(x => x.rule) }));

  const altSbbNodes = enf => {
    const n = sbbNodes(enf);
    return {
      ...n,
      'Alt Seated': {
        judges: [{
          seat: 'x-ai/grok-4',
          api_model: 'x-ai/grok-4',
          body: { messages: [{ role: 'user', content: '[CR1]\nJohn 1:1' }] },
        }],
        bodies: [acxBodyPayload],
        alt_seats: [{ seat: 'x-ai/grok-4' }],
        enf421_rows: [],
      },
      'Alt Judge Enforcer Build': [],
    };
  };
  const altDisRow = { ...panelDisRow, seat_role: 'alternate' };
  const altSbbOff = runNodeCode(candWf, 'Alt Send Back Build', { fromMap: true, input: [{ bodies: [acxBodyPayload], alt_needed: false, enf428_rows: [altDisRow] }], nodes: altSbbNodes(false) })[0].json;
  const altSbbOn = runNodeCode(candWf, 'Alt Send Back Build', { fromMap: true, input: [{ bodies: [acxBodyPayload], alt_needed: false, enf428_rows: [altDisRow] }], nodes: altSbbNodes(true) })[0].json;
  check('S4 Alt Send Back Build respects assume_enforce=false vs true',
    !altSbbOff.sb_skip && !(altSbbOff.items || []).some(i => i.rule === 'E-ASSUME') &&
    !altSbbOn.sb_skip && (altSbbOn.items || []).some(i => i.rule === 'E-ASSUME') &&
    String(altSbbOn.msg).includes('(E-ASSUME, ENFORCED, pkgACX)'));

  // 4f. CRITICAL WRONG-IF TRAP: Synthetic E-ASSUME injected into Send Back Record with judge SILENCE & wrong KEEP
  const synthSbBuild = {
    sb_skip: false,
    run_token: 'RT-D2',
    seat: 'x-ai/grok-4',
    api_model: 'x-ai/grok-4',
    msg: 'PROMPT',
    items: [{
      sid: 'S1', rule: 'E-ASSUME', item: 'premise listed against the defender 1 FACT 1',
      line: 'CONCEDED LINKS: 0', reason: 'test',
      acx: { side: 'DEFENDER', n: 1, k: 1, fact: 'Joseph of Judah', r2: false },
    }],
  };
  const sbrNodes = (assumeEnf) => ({
    ...sbCommonMissing,
    'Init Seats': { run_token: 'RT-D2', assume_enforce: assumeEnf },
    'Judge Enforcer Record': { bodies: [acxBodyPayload], alt_needed: false },
    'Panel Cure Check': { bodies: [acxBodyPayload] },
    'Send Back Build': [clone(synthSbBuild)],
    'Assume Check Record': acrDefault,
    'Resolve Seats': { jlabel: {} },
  });
  const sbrSilentOff = runNodeCode(candWf, 'Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'No answer to S1 at all.' } }] }],
    nodes: sbrNodes(false),
  })[0].json;
  const sbrPayloadOff = JSON.parse(sbrSilentOff.bodies[0]).payload;
  check('S4 WRONG-IF TRAP: Synthetic silent E-ASSUME NEVER sets silent, ACXM, or increments drv_uncured',
    sbrPayloadOff.drv_uncured === 0 &&
    sbrSilentOff.alt_needed === false &&
    sbrSilentOff.sendback.silent_counted.length === 0 &&
    sbrSilentOff.sendback.acx_counted.length === 0 &&
    !sbrPayloadOff.verdict_raw.includes('SEND-BACK SILENCE') &&
    !sbrPayloadOff.verdict_raw.includes('ASSUMPTION UNCURED') &&
    String(sbrSilentOff.sb_rows[0].cure_reason).includes('ASSUMPTION TRIAL: it removes no seat'),
    JSON.stringify({ drv_uncured: sbrPayloadOff.drv_uncured, sb: sbrSilentOff.sendback }));

  const sbrKeepOff = runNodeCode(candWf, 'Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'SENDBACK: S1 || KEEP || Because reasoning' } }] }],
    nodes: sbrNodes(false),
  })[0].json;
  check('S4 WRONG-IF TRAP: Bad KEEP on synthetic E-ASSUME still never pushes ACXM or increments drv_uncured when assume_enforce=false',
    JSON.parse(sbrKeepOff.bodies[0]).payload.drv_uncured === 0 &&
    sbrKeepOff.sendback.acx_counted.length === 0);

  const sbrWnrOff = runNodeCode(candWf, 'Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'No answer to S1 at all.' } }] }],
    nodes: sbrNodes(false),
  })[0].json;
  const sbrWnrOn = runNodeCode(candWf, 'Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'No answer to S1 at all.' } }] }],
    nodes: sbrNodes(true),
  })[0].json;
  const sbrSilentOn = runNodeCode(candWf, 'Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'No items need changes here.' } }] }],
    nodes: sbrNodes(true),
  })[0].json;
  const altSbrNodes = enf => {
    const n = sbrNodes(enf);
    return {
      ...n,
      'Alt Judge Enforcer Record': n['Judge Enforcer Record'],
      'Alt Seated': { bodies: [acxBodyPayload] },
      'Alt Send Back Build': n['Send Back Build'],
    };
  };
  const altSbrOff = runNodeCode(candWf, 'Alt Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'No items need changes here.' } }] }],
    nodes: altSbrNodes(false),
  })[0].json;
  const altSbrOn = runNodeCode(candWf, 'Alt Send Back Record', {
    fromMap: true,
    input: [{ choices: [{ message: { content: 'No items need changes here.' } }] }],
    nodes: altSbrNodes(true),
  })[0].json;
  check('S4 Send Back Record WRITTEN-NOT-READ on E-ASSUME leaves drv_uncured=0 when assume_enforce=false',
    JSON.parse(sbrWnrOff.bodies[0]).payload.drv_uncured === 0 &&
    sbrWnrOff.sendback.acx_counted.length === 0 &&
    String((sbrWnrOff.sb_rows[0] || {}).cure_reason || '').includes('ASSUMPTION TRIAL: it removes no seat'));
  check('S4 assume_enforce=true opt-in restores Send Back WRITTEN-NOT-READ ACXM count on E-ASSUME',
    JSON.parse(sbrWnrOn.bodies[0]).payload.drv_uncured === 1 &&
    sbrWnrOn.sendback.acx_counted.length === 1 &&
    String((sbrWnrOn.sb_rows[0] || {}).cure_reason || '').includes('ASSUMPTION ENFORCED'));
  check('S4 assume_enforce=true opt-in restores Send Back true silence count on E-ASSUME',
    JSON.parse(sbrSilentOn.bodies[0]).payload.drv_uncured === 1 &&
    sbrSilentOn.sendback.silent_counted.length === 1);
  check('S4 Alt Send Back Record respects assume_enforce=false vs true on true silence',
    JSON.parse(altSbrOff.bodies[0]).payload.drv_uncured === 0 &&
    altSbrOff.sendback.silent_counted.length === 0 &&
    JSON.parse(altSbrOn.bodies[0]).payload.drv_uncured === 1 &&
    altSbrOn.sendback.silent_counted.length === 1);

  // 4g. Build Save Body ...d spread & non-null §27 verification on stored Run 45417 with Trim B cec_skip=true
  const f45417 = JSON.parse(readText('inputs/run_45417_result.json'));
  const r45417 = Array.isArray(f45417) ? f45417[0] : f45417;
  const bsbOut = runNodeCode(candWf, 'Build Save Body', {
    input: [{
      run_token: 'RT-45417-TRIMS',
      topic: r45417.topic,
      sd: r45417.debate_date,
      gl: r45417.guards_loaded || [],
      cr1: r45417.claude_r1, cr2: r45417.claude_r2, cr3: r45417.engine_r3, cr4: r45417.defender_r4,
      gr1: r45417.engine_r1, gr2: r45417.engine_r2, dr3: r45417.challenger_r3, dr4: r45417.challenger_r4,
      synthesis: r45417.synthesis,
      independent_verdict_raw: r45417.independent_verdict_raw,
      judge_model: r45417.judge_model || 'openai/gpt-5',
      custom_keep_prev: 'KEEP_ME_SPREAD',
    }],
    nodes: {
      'Init Seats': {
        run_token: 'RT-45417-TRIMS', queue_id: 999,
        panel_expected: r45417.panel_expected || ['qwen/qwen-max', 'openai/gpt-5', 'x-ai/grok-4'],
        panel_order: ['qwen/qwen-max', 'openai/gpt-5', 'x-ai/grok-4'],
        alt_order: [], seat_left_out: [],
        defender: { engine: 'anthropic', profile: 'oracle' },
        challenger: { engine: 'anthropic', profile: 'plain' },
      },
      'Resolve Seats': { defender: { model: 'claude' }, challenger: { model: 'claude' } },
      'Init with Guards': { d_served: [], c_served: [], rc_count: 1, rc_raw_count: 1, rc_dropped_labels: [] },
      'Close Enforcer Record': { cec: { skipped: false, confirmed: [], reversed: [], rows: [], no_answer: [], errors: [] } },
      'Quote Report': { checked: 10, matches: 10, not_checked: 0, mismatches: 0, items: [] },
      'L2 Count Plan': { __missing: true },
      'Build Synthesis': { __missing: true },
      'Synthesis Normalizer': { __missing: true },
      'Verdict Normalizer': { __missing: true },
      'Diagnostic Normalizer': { __missing: true },
      'Lazy Accept SJ Call': { __missing: true },
      'Lazy Accept SJ Return Call': { __missing: true },
      'Cure Call openrouter': { __missing: true },
      'D1 Extract': { __missing: true }, 'C1 Extract': { __missing: true }, 'D2 Extract': { __missing: true }, 'C2 Extract': { __missing: true },
      'D3 Extract': { __missing: true }, 'C3 Extract': { __missing: true }, 'D4 Extract': { __missing: true }, 'C4 Extract': { __missing: true },
      'C1B Extract': { __missing: true }, 'D2B Extract': { __missing: true }, 'C2B Extract': { __missing: true }, 'D3B Extract': { __missing: true },
      'C3B Extract': { __missing: true }, 'D4B Extract': { __missing: true }, 'C4B Extract': { __missing: true },
      'D1 Check': { __missing: true },
      'Fence Check': { fence: {} },
      'Accept Final': { acc: { seats: [] } },
      'Alternate Merge': { alternates_seated: [], alternates_tried: [], bodies: [], drv_removed: [], enforcer_log: [] },
      'Anticheat Record': { __missing: true },
      'QR Merge': { __missing: true },
    },
  })[0].json;
  check('S4 §27 Run 45417 Build Save Body ...prev spread & non-null saveBody with Close Enforcer active',
    bsbOut.custom_keep_prev === 'KEEP_ME_SPREAD' &&
    bsbOut.saveBody && bsbOut.saveBody.topic === r45417.topic &&
    typeof bsbOut.saveBody.synthesis === 'string' && bsbOut.saveBody.synthesis.length > 0 &&
    typeof bsbOut.saveBody.review_notes === 'string' && bsbOut.saveBody.review_notes.length > 0 &&
    Array.isArray(bsbOut.saveBody.panel_expected) && bsbOut.saveBody.panel_expected.length > 0);

  const m270 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45270', 'meta.json'), 'utf8'));
  const r137 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45137', 'debate_results.json'), 'utf8'));
  const read45270 = nm => fs.readFileSync(path.join(ROOT, 'inputs', 'run_45270', nm), 'utf8').replace(/\r\n/g, '\n');
  for (const fx of [
    {
      tag: '45270',
      inp: {
        topic: m270.topic,
        sd: String(m270.created_at || '').slice(0, 10),
        gl: [],
        cr1: read45270('C1_claude_r1.txt'), cr2: read45270('C2_claude_r2.txt'),
        cr3: read45270('D3_engine_r3.txt'), cr4: read45270('D4_defender_r4.txt'),
        gr1: read45270('D1_engine_r1.txt'), gr2: read45270('D2_engine_r2.txt'),
        dr3: read45270('C3_challenger_r3.txt'), dr4: read45270('C4_challenger_r4.txt'),
        synthesis: read45270('synthesis.txt'),
        independent_verdict_raw: '',
        judge_model: 'openai/gpt-5',
        custom_keep_prev: 'KEEP_ME_SPREAD',
      },
    },
    {
      tag: '45137',
      inp: {
        topic: r137.topic,
        sd: r137.debate_date,
        gl: r137.guards_loaded || [],
        cr1: r137.claude_r1, cr2: r137.claude_r2, cr3: r137.engine_r3, cr4: r137.defender_r4,
        gr1: r137.engine_r1, gr2: r137.engine_r2, dr3: r137.challenger_r3, dr4: r137.challenger_r4,
        synthesis: r137.synthesis,
        independent_verdict_raw: r137.independent_verdict_raw || '',
        judge_model: r137.judge_model || 'openai/gpt-5',
        custom_keep_prev: 'KEEP_ME_SPREAD',
      },
    },
  ]) {
    const out = runNodeCode(candWf, 'Build Save Body', {
      input: [fx.inp],
      nodes: {
        'Init Seats': {
          run_token: 'RT-' + fx.tag + '-TRIMS', queue_id: 999,
          panel_expected: ['qwen/qwen-max', 'openai/gpt-5', 'x-ai/grok-4'],
          panel_order: ['qwen/qwen-max', 'openai/gpt-5', 'x-ai/grok-4'],
          alt_order: [], seat_left_out: [],
          defender: { engine: 'anthropic', profile: 'oracle' },
          challenger: { engine: 'anthropic', profile: 'plain' },
        },
        'Resolve Seats': { defender: { model: 'claude' }, challenger: { model: 'claude' } },
        'Init with Guards': { d_served: [], c_served: [], rc_count: 1, rc_raw_count: 1, rc_dropped_labels: [] },
        'Close Enforcer Record': { cec: { skipped: false, confirmed: [], reversed: [], rows: [], no_answer: [], errors: [] } },
        'Quote Report': { checked: 10, matches: 10, not_checked: 0, mismatches: 0, items: [] },
        'L2 Count Plan': { __missing: true },
        'Build Synthesis': { __missing: true },
        'Synthesis Normalizer': { __missing: true },
        'Verdict Normalizer': { __missing: true },
        'Diagnostic Normalizer': { __missing: true },
        'Lazy Accept SJ Call': { __missing: true },
        'Lazy Accept SJ Return Call': { __missing: true },
        'Cure Call openrouter': { __missing: true },
        'D1 Extract': { __missing: true }, 'C1 Extract': { __missing: true }, 'D2 Extract': { __missing: true }, 'C2 Extract': { __missing: true },
        'D3 Extract': { __missing: true }, 'C3 Extract': { __missing: true }, 'D4 Extract': { __missing: true }, 'C4 Extract': { __missing: true },
        'C1B Extract': { __missing: true }, 'D2B Extract': { __missing: true }, 'C2B Extract': { __missing: true }, 'D3B Extract': { __missing: true },
        'C3B Extract': { __missing: true }, 'D4B Extract': { __missing: true }, 'C4B Extract': { __missing: true },
        'D1 Check': { __missing: true },
        'Fence Check': { fence: {} },
        'Accept Final': { acc: { seats: [] } },
        'Alternate Merge': { alternates_seated: [], alternates_tried: [], bodies: [], drv_removed: [], enforcer_log: [] },
        'Anticheat Record': { __missing: true },
        'QR Merge': { __missing: true },
      },
    })[0].json;
    check('S4 §27 Run ' + fx.tag + ' Build Save Body ...prev spread & non-null saveBody with Close Enforcer active',
      out.custom_keep_prev === 'KEEP_ME_SPREAD' &&
      out.saveBody && out.saveBody.topic === fx.inp.topic &&
      typeof out.saveBody.synthesis === 'string' && out.saveBody.synthesis.length > 0 &&
      typeof out.saveBody.review_notes === 'string' &&
      Array.isArray(out.saveBody.panel_expected) && out.saveBody.panel_expected.length > 0);
  }
}

console.log(`\nTOTAL CHECKS: ${passed + failed}, PASSED: ${passed}, FAILED: ${failed}`);
if (failed > 0) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
