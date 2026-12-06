#!/usr/bin/env node
'use strict';
/**
 * Comprehensive Offline VM + Stored-Run Replay Verifier for Revision 49 (REV49-1..REV49-7).
 *
 * Rebuilds REAL production functions straight from:
 *   - Base Main Rev 48.1:      live_snapshots/wf_main_rev48_1_readback.json
 *   - Candidate Main Rev 49:   candidate/rev49_fixes/wf_main_rev49_fixes.json
 *   - Base Direct Rev 42:      live_snapshots/wf_direct_rev42_readback.json
 *   - Candidate Direct Rev 49: candidate/rev49_fixes/wf_direct_rev49_fixes.json
 *
 * Executes side-by-side Base vs Candidate checks against REAL stored Run 45763,
 * Run 45733, and Run 45685 artifacts plus positive, negative, and adversarial controls.
 * Strictly read-only & offline. Exits 0 iff 0 failures.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = __dirname;
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev48_1_readback.json');
const CAND_MAIN_PATH = path.join(OUT, 'wf_main_rev49_fixes.json');
const BASE_DIRECT_PATH = path.join(ROOT, 'live_snapshots', 'wf_direct_rev42_readback.json');
const CAND_DIRECT_PATH = path.join(OUT, 'wf_direct_rev49_fixes.json');
const MANIFEST_PATH = path.join(OUT, 'manifest.json');

const RUN45763_RES = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45763_result.json'), 'utf8'));
const RUN45763_ENF = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45763_enforcer.json'), 'utf8'));
const RUN45733_RES = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45733_result.json'), 'utf8'));
const RUN45685_RES = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45685_result.json'), 'utf8'));

let PASS = 0;
let FAIL = 0;
const FAILURES = [];

function check(id, cond, detail) {
  if (cond) {
    PASS++;
    console.log(`[PASS] ${id}: ${detail}`);
  } else {
    FAIL++;
    FAILURES.push(`${id}: ${detail}`);
    console.error(`[FAIL] ${id}: ${detail}`);
  }
}

function loadWf(p) {
  return C.loadWorkflow(fs.readFileSync(p, 'utf8')).wf;
}

function getLibParts(wf) {
  const sl = wf.nodes.find(n => n.name === 'Shared Library');
  return C.splitLib(sl.parameters.jsCode);
}

function rebuildMapEntry(parts, key) {
  return C.rebuild(parts.lines, parts.map[key]);
}

function makeDollar(map) {
  return function $(name) {
    if (!(name in map)) {
      return {
        isExecuted: false,
        first() { throw new Error('missing mock node: ' + name); },
        all() { return []; },
      };
    }
    const v = map[name];
    const arr = Array.isArray(v) ? v.map(x => ({ json: x })) : [{ json: v }];
    return {
      isExecuted: true,
      params: v && v.params ? v.params : undefined,
      first() { return arr[0]; },
      all() { return arr; },
      itemMatching(i) { return arr[i] || arr[0]; },
    };
  };
}

// Helper: extract functions from a rebuilt MAP entry by slicing before top-level n8n return/execution
function evalSlice(src, exportExpr, extraCtx) {
  const sandbox = Object.assign({
    console,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Set,
    Map,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
  }, extraCtx || {});
  return vm.runInNewContext(`(function(){\n${src}\nreturn (${exportExpr});\n})()`, sandbox);
}

function runAsyncCode(code, $, $input) {
  const sandbox = {
    $,
    $input,
    console,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Set,
    Map,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
  };
  return vm.runInNewContext(`(async function(){\n${code}\n})()`, sandbox);
}

async function main() {
  const baseMain = loadWf(BASE_MAIN_PATH);
  const candMain = loadWf(CAND_MAIN_PATH);
  const baseDirect = loadWf(BASE_DIRECT_PATH);
  const candDirect = loadWf(CAND_DIRECT_PATH);
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  const baseParts = getLibParts(baseMain);
  const candParts = getLibParts(candMain);

  console.log('=== SECTION 0: STRUCTURAL & HYGIENE INVARIANTS ===');
  check('S0-1', candMain.nodes.length === 508 && candParts.lines.length === 3953,
    `nodes=${candMain.nodes.length}, lib_lines=${candParts.lines.length}`);
  check('S0-2', JSON.stringify(candMain.connections) === JSON.stringify(baseMain.connections),
    'Main connections 100% untouched');
  check('S0-3', Object.keys(manifest.main.atomic_package_reverts).length === 6 &&
    Object.values(manifest.main.atomic_package_reverts).every(x => x.isolated_repack_ok && x.roundtrip_base_canon_match),
    'All 6 atomic per-package revert manifests built and roundtrip-verified');
  check('S0-4', candDirect.nodes.length === 16 && JSON.stringify(candDirect.connections) === JSON.stringify(baseDirect.connections),
    'Direct LLM Call stays 16 nodes, connections untouched');
  const retryNodes = manifest.direct_llm_call.candidate.retry_nodes_updated;
  const allRetryOk = retryNodes.length === 9 && retryNodes.every(nm => {
    const bn = baseDirect.nodes.find(x => x.name === nm);
    const cn = candDirect.nodes.find(x => x.name === nm);
    return cn.retryOnFail === true && cn.maxTries === 3 && cn.waitBetweenTries === 5000 &&
      cn.onError === 'continueRegularOutput' &&
      JSON.stringify(cn.parameters) === JSON.stringify(bn.parameters) &&
      JSON.stringify(cn.credentials) === JSON.stringify(bn.credentials);
  });
  check('S0-5', allRetryOk, 'All 9 Direct Call * HTTP nodes have retryOnFail=true/maxTries=3/waitBetweenTries=5000 with zero param/cred drift');

  // =========================================================================
  // SECTION 1: REV49-1 (K-C 70474 cureVerdicts + gcp2024 clearance + rmrOf)
  // =========================================================================
  console.log('\n=== SECTION 1: REV49-1 (K-C 70474 & gcp2024) ===');

  function loadCureFns(parts) {
    const src = rebuildMapEntry(parts, 'Panel Cure Normalize 1');
    const cut = src.indexOf('return $input.all()');
    const wrapped = src.slice(0, cut) + 'return { cureVerdicts, cureLines };\n' + src.slice(cut);
    return evalSlice(wrapped, 'null', {
      $: makeDollar({
        'Send Back Record': {},
        'Gate Build': [{ gate_skip: true }],
      }),
    });
  }

  const baseCure = loadCureFns(baseParts);
  const candCure = loadCureFns(candParts);

  const row70474 = RUN45763_ENF.find(r => r.id === 70474);
  const kcItem70474 = {
    rule: 'K-C',
    link: row70474.item,
    line: row70474.flagged_line,
    side: 'DEFENDER',
  };
  const reply70474 = { ok: true, text: row70474.full_reply };
  const baseV70474 = baseCure.cureVerdicts([kcItem70474], reply70474, {}, { seat: 'qwen4max' })[0];
  const candV70474 = candCure.cureVerdicts([kcItem70474], reply70474, {}, { seat: 'qwen4max' })[0];

  check('R49-1a-live', baseV70474.status === 'UNCURED' && /without exactly one CORRECTED RESULT/.test(baseV70474.why || ''),
    `Base row 70474: status=${baseV70474.status} why=${baseV70474.why}`);
  check('R49-1a-cand', candV70474.status === 'CURED',
    `Candidate row 70474: status=${candV70474.status} why=${candV70474.why}`);

  // V087-4 Adversarial: dash-delimited flagged collision line
  const kcDashItem = {
    rule: 'K-C',
    link: 'D4 vs C3',
    line: row70474.flagged_line.replace('D4 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN', 'D4 vs C3 (Matthew 1:20) -- DEFENDER LINK BROKEN'),
    side: 'DEFENDER',
  };
  const baseVDash = baseCure.cureVerdicts([kcDashItem], reply70474, {}, { seat: 'qwen4max' })[0];
  const candVDash = candCure.cureVerdicts([kcDashItem], reply70474, {}, { seat: 'qwen4max' })[0];
  check('R49-1b-dash', baseVDash.status === 'UNCURED' && candVDash.status === 'CURED',
    `Dash-delimited K-C flagged line: base=${baseVDash.status}, cand=${candVDash.status}`);

  // Negative controls for LIB[1251]
  const kcFromUndItem = {
    rule: 'K-C',
    link: 'D4 vs C3',
    line: row70474.flagged_line.replace('DEFENDER LINK BROKEN', 'UNDERDETERMINED'),
    side: 'DEFENDER',
  };
  const candVFromUnd = candCure.cureVerdicts([kcFromUndItem], reply70474, {}, { seat: 'qwen4max' })[0];
  check('R49-1c-neg-new-broken', candVFromUnd.status === 'UNCURED' && /CORRECTED RESULT/.test(candVFromUnd.why || ''),
    `Negative control (UNDERDETERMINED -> DEFENDER LINK BROKEN without CORRECTED RESULT): ${candVFromUnd.status}`);

  const kcFlippedSide = {
    rule: 'K-C',
    link: 'D4 vs C3',
    line: row70474.flagged_line.replace('DEFENDER LINK BROKEN', 'CHALLENGER LINK BROKEN'),
    side: 'DEFENDER',
  };
  const candVFlipped = candCure.cureVerdicts([kcFlippedSide], reply70474, {}, { seat: 'qwen4max' })[0];
  check('R49-1d-neg-flip-side', candVFlipped.status === 'UNCURED' && /CORRECTED RESULT/.test(candVFlipped.why || ''),
    `Negative control (CHALLENGER LINK BROKEN -> DEFENDER LINK BROKEN without CORRECTED RESULT): ${candVFlipped.status}`);

  const badAbsenceReply = {
    ok: true,
    text: row70474.full_reply.replace(
      'whose own words give that begetting as of the Holy Ghost, read with [L3] Luke 1:35 and [L3] Matthew 1:18.',
      'which states no human father and no verse states Joseph begat him.'
    ),
  };
  const candVStillAbsence = candCure.cureVerdicts([kcItem70474], badAbsenceReply, {}, { seat: 'qwen4max' })[0];
  check('R49-1e-neg-still-absence', candVStillAbsence.status === 'UNCURED',
    `Negative control (restated still keeps absence ground): ${candVStillAbsence.status} (${candVStillAbsence.why})`);

  // 1f: gcp2024 + rmrOf real qwen4max replay
  function loadGateFns(parts) {
    const src = rebuildMapEntry(parts, 'Gate Record');
    const cut = src.indexOf('const PB0=');
    const wrapped = src.slice(0, cut) + 'return { gcp2024, sbApply2024, enfStatus, gateNewK2024 };\n' + src.slice(cut);
    return evalSlice(wrapped, 'null', {
      $: makeDollar({
        'Send Back Record': {},
        'Gate Build': [{ gate_skip: true }],
      }),
    });
  }
  function loadRmrFn(parts) {
    const src = rebuildMapEntry(parts, 'Alternate Merge Seat');
    const cut = src.indexOf('const bodies=PP.bodies.slice();');
    const wrapped = src.slice(0, cut) + 'return { rmrOf, enfStatus };\n' + src.slice(cut);
    return evalSlice(wrapped, 'null', {
      $: makeDollar({
        'Panel Cure Check': { bodies: [], summary: [] },
        'Init Seats': {},
      }),
    });
  }

  const baseGate = loadGateFns(baseParts);
  const candGate = loadGateFns(candParts);
  const candRmr = loadRmrFn(candParts);

  const qRawFull = RUN45763_RES.drv_removed[0].verdict_raw;
  const kcAuditLine = qRawFull.split('\n').find(l => l.includes('RULE: K-C; RESULT: UNCURED'));
  const s5Row = RUN45763_ENF.find(r => r.seat === 'qwen4max' && r.kind === 'send_back' && /^SENDBACK:\s*S5\b/.test(r.response_line || ''));
  const s5To = s5Row.response_line.replace(/^SENDBACK:\s*S5\s*\|\|\s*CHANGE TO:\s*/i, '').split(' || ')[0].trim();

  // Construct pre-send-back judgment JSON holding the original K-C flagged line + AUDIT v21 K-C UNCURED
  const preSbJudgmentObj = {
    verdict_tag: 'BROKEN',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    reasoning: [
      'RESULT: CHALLENGER WINS -- test',
      'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
      'KEYSTONE: D6 -- STANDS -- test',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- none counted',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0 -- none counted',
      'COLLISION POINTS',
      row70474.flagged_line,
    ].join('\n'),
  };
  const preSbRaw = JSON.stringify(preSbJudgmentObj, null, 2) + '\n' + kcAuditLine;
  const preSbBody = JSON.stringify({
    payload: {
      judge_seat: 'qwen4max',
      verdict_tag: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
      drv_uncured: 1,
      verdict_raw: preSbRaw,
    },
  });
  const s5SbItems = [{
    seat: 'qwen4max',
    sid: 'S5',
    rule: 'E-COL',
    item: 'COLLISION D4 vs C3',
    line: row70474.flagged_line,
    ans: 'CHANGE',
    to: s5To,
    why: 'regraded UNDERDETERMINED',
  }];

  const baseGcpRes = baseGate.gcp2024([preSbBody], s5SbItems, { judges: [] });
  const candGcpRes = candGate.gcp2024([preSbBody], s5SbItems, { judges: [] });
  const candGcpParsed = candGcpRes ? JSON.parse(candGcpRes[0]).payload : null;
  const rmrAfterGcp = candGcpParsed ? candRmr.rmrOf(candGcpParsed.verdict_raw, candGcpParsed.drv_uncured, r => candRmr.enfStatus(r) === 'LIVE') : null;

  check('R49-1f-gcp-base', baseGcpRes === null, `Base gcp2024 ignores K-C UNCURED (result=${baseGcpRes})`);
  check('R49-1f-gcp-cand', candGcpParsed !== null && candGcpParsed.drv_uncured === 0 &&
    /\[AUDIT v52: CURE COUNT OFF \(pkgGCP\) -- SEAT: qwen4max; ITEM: D4 vs C3; RULE: K-C;/.test(candGcpParsed.verdict_raw),
    `Candidate gcp2024 clears stale K-C: drv_uncured=${candGcpParsed && candGcpParsed.drv_uncured}`);
  check('R49-1f-rmr', rmrAfterGcp && rmrAfterGcp.match === true && rmrAfterGcp.total === 0,
    `rmrOf after gcp2024: ${JSON.stringify(rmrAfterGcp)}`);

  // Negative control: if S5 does NOT clear the K-C defect (keeps "no verse states it"), gcp2024 MUST NOT clear drv_uncured
  const badS5Items = [{
    ...s5SbItems[0],
    to: 'D4 vs C3 (Matthew 1:20): UNDERDETERMINED -- no single verse states it in its own words -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" -- no verse states it.',
  }];
  const candGcpNeg = candGate.gcp2024([preSbBody], badS5Items, { judges: [] });
  check('R49-1g-gcp-neg', candGcpNeg === null, `Negative control (send-back keeps K-C defect): gcp2024 result=${candGcpNeg}`);

  // =========================================================================
  // SECTION 2: REV49-2 (Fail-Closed Send-Back Transport Error + Alt Merge 1)
  // =========================================================================
  console.log('\n=== SECTION 2: REV49-2 (Send-Back Transport Failure & Alternate Merge 1) ===');

  const argonSbRows = RUN45763_ENF.filter(r => r.seat === 'argon' && r.kind === 'send_back' && r.reply_error);
  const argonErrStr = argonSbRows[0].reply_error;
  const argonItems = argonSbRows.map((r, idx) => ({
    sid: 'S' + (idx + 1),
    rule: r.rule,
    item: r.item,
    line: r.flagged_line || '',
    reason: r.cure_reason || '',
    ...(r.rule === 'E-LAY' ? { lay: { kind: 'COL', trial: false } } : {}),
    ...(r.rule === 'E-L2G' ? { l2g: { fault: 'unquoted' } } : {}),
  }));

  async function runAltSendBackRecord(parts, items, errMsg, seat) {
    const src = rebuildMapEntry(parts, 'Alt Send Back Record');
    const bodyObj = {
      payload: {
        judge_seat: seat,
        verdict_tag: 'BROKEN',
        drv_uncured: 0,
        verdict_raw: JSON.stringify({ verdict_tag: 'BROKEN', reasoning: 'RESULT: CHALLENGER WINS' }),
      },
    };
    const passObj = {
      bodies: [JSON.stringify(bodyObj)],
      summary: [{ seat }],
      alt_needed: false,
    };
    const $ = makeDollar({
      'Alt Send Back Build': [{
        sb_skip: false,
        seat,
        api_model: 'google/gemini-4-argon',
        run_token: 'ODV1-45763-ioc9yblp',
        msg: 'send-back prompt',
        items,
      }],
      'Alt Judge Enforcer Record': passObj,
      'Alt Seated': passObj,
      'Init Seats': { assume_enforce: false },
    });
    const $input = {
      all: () => [{ json: errMsg ? { error: { message: errMsg } } : { choices: [{ message: { content: 'SENDBACK: S1 || KEEP || ok' } }] } }],
      first: () => ({ json: errMsg ? { error: { message: errMsg } } : { choices: [{ message: { content: 'SENDBACK: S1 || KEEP || ok' } }] } }),
    };
    const out = await runAsyncCode(src, $, $input);
    return out[0].json;
  }

  const baseArgonOut = await runAltSendBackRecord(baseParts, argonItems, argonErrStr, 'argon');
  const candArgonOut = await runAltSendBackRecord(candParts, argonItems, argonErrStr, 'argon');

  const baseArgonP = JSON.parse(baseArgonOut.bodies[0]).payload;
  const candArgonP = JSON.parse(candArgonOut.bodies[0]).payload;
  const rmrArgon = candRmr.rmrOf(candArgonP.verdict_raw, candArgonP.drv_uncured, r => candRmr.enfStatus(r) === 'LIVE');

  check('R49-2a-base', baseArgonP.drv_uncured === 0 && !baseArgonOut.alt_needed,
    `Base argon 49/49 HTTP 503: drv_uncured=${baseArgonP.drv_uncured}, alt_needed=${baseArgonOut.alt_needed}`);
  check('R49-2a-cand', candArgonP.drv_uncured === 1 && candArgonOut.alt_needed === true &&
    candArgonOut.sendback.transport_failed_counted.length === 1 &&
    candArgonOut.sendback.transport_failed_counted[0].enforced_count === 23 &&
    candArgonOut.sendback.transport_failed_counted[0].total_count === 49 &&
    /\[AUDIT v41: SEND-BACK TRANSPORT FAILURE -- SEAT: argon; ITEMS: TRANSPORT_FAILURE \(23 enforced of 49 items/.test(candArgonP.verdict_raw),
    `Candidate argon 49/49 HTTP 503: drv_uncured=${candArgonP.drv_uncured}, enforced=${candArgonOut.sendback.transport_failed_counted[0].enforced_count}/49`);
  check('R49-2b-rmr', rmrArgon.match === true && rmrArgon.total === 1 &&
    rmrArgon.rules[0] === 'SEND-BACK TRANSPORT FAILURE x1',
    `rmrOf on argon transport failure: ${JSON.stringify(rmrArgon)}`);

  // V087-3 Adversarial: semicolon-laden error message round-trips through rmrOf
  const semiOut = await runAltSendBackRecord(candParts, argonItems.slice(0, 4), 'HTTP 503; UNAVAILABLE; upstream [overloaded]; retry later', 'argon');
  const semiP = JSON.parse(semiOut.bodies[0]).payload;
  const rmrSemi = candRmr.rmrOf(semiP.verdict_raw, semiP.drv_uncured, r => candRmr.enfStatus(r) === 'LIVE');
  check('R49-2c-semicolon', semiP.drv_uncured === 1 && rmrSemi.match === true && rmrSemi.total === 1 &&
    rmrSemi.rules[0] === 'SEND-BACK TRANSPORT FAILURE x1',
    `Adversarial semicolon err round-trip: ${JSON.stringify(rmrSemi)}`);

  // 2d: Negative controls (record-only/trial items ONLY -> drv_uncured stays 0; non-error clean reply -> unchanged)
  const recordOnlyItems = [
    { sid: 'S1', rule: 'E-L2G', item: 'gloss', line: 'L1', reason: 'r', l2g: { fault: 'x' } },
    { sid: 'S2', rule: 'E-GRT', item: 'grant', line: 'L2', reason: 'r', grt3: { fault: 'x' } },
    { sid: 'S3', rule: 'E-REVCLOSE', item: 'rev', line: 'L3', reason: 'r', rvc: true },
    { sid: 'S4', rule: 'E-LAY', item: 'lay', line: 'L4', reason: 'r', lay: { trial: true } },
    { sid: 'S5', rule: 'E-ASSUME', item: 'ass', line: 'L5', reason: 'r', acx: { side: 'DEFENDER', n: 1 } },
    { sid: 'S6', rule: 'E-ANS', item: 'ans', line: 'L6', reason: 'r' },
  ];
  const recOnlyOut = await runAltSendBackRecord(candParts, recordOnlyItems, '503 Service Unavailable', 'argon');
  const recOnlyP = JSON.parse(recOnlyOut.bodies[0]).payload;
  check('R49-2d-neg-record-only', recOnlyP.drv_uncured === 0 && recOnlyOut.sendback.transport_failed_counted.length === 0,
    `Negative control (503 on record-only/trial items): drv_uncured=${recOnlyP.drv_uncured}, tfail=${recOnlyOut.sendback.transport_failed_counted.length}`);

  const okReplyOut = await runAltSendBackRecord(candParts, [{ sid: 'S1', rule: 'E-L2G', item: 'gloss', line: 'L1', reason: 'r', l2g: { fault: 'x' } }], null, 'argon');
  check('R49-2e-neg-ok', okReplyOut.sendback.transport_failed_counted.length === 0,
    `Negative control (clean reply err=null): tfail=${okReplyOut.sendback.transport_failed_counted.length}`);

  // 2f: Alternate Merge 1 unseating replay with Candidate Alt Send Back Record output
  const am1Src = rebuildMapEntry(candParts, 'Alternate Merge 1');
  const preRemovedBody = JSON.stringify({
    payload: {
      judge_seat: 'qwen4max',
      verdict_tag: 'BROKEN',
      drv_uncured: 1,
      verdict_raw: '{"verdict_tag":"BROKEN","reasoning":"orig"}',
    },
  });
  const am1Dollar = makeDollar({
    'Alternate Merge Seat': {
      bodies: [candArgonOut.bodies[0]],
      summary: [{ seat: 'argon', verdict_tag: 'BROKEN' }],
      panel_effective: {},
      alternates_seated: [{ alternate_seat: 'argon', removed_seat: 'qwen4max' }],
      drv_removed: [{ seat: 'qwen4max', replaced_by: 'argon' }],
      alternates_tried: [{ seat: 'qwen4max', alternate: 'argon', result: 'SEATED', why: '' }],
      enforcer_log: [],
    },
    'Alt Seated': {
      run_token: 'ODV1-45763-ioc9yblp',
      alt_seats: [{ seat: 'argon', idx: 0, body_idx: 0, removed_seat: 'qwen4max', api_model: 'google/gemini-4-argon' }],
      bodies: [candArgonOut.bodies[0]],
      judges: [{ seat: 'argon', idx: 0, removed_seat: 'qwen4max', api_model: 'google/gemini-4-argon', body: { messages: [] } }],
    },
    'Alt Gate Record': {
      bodies: [candArgonOut.bodies[0]],
      gate_rows: [],
      sb_items: candArgonOut.sb_items,
    },
    'Alt Send Back Record': candArgonOut,
    'Alt Judge Enforcer Record': { je_rows: [] },
    'Panel Cure Check': {
      bodies: [preRemovedBody],
      summary: [{ seat: 'qwen4max', verdict_tag: 'BROKEN' }],
    },
  });
  const am1Out = (await runAsyncCode(am1Src, am1Dollar, { all: () => [], first: () => ({ json: {} }) }))[0].json;
  const restoredBodyP = JSON.parse(am1Out.bodies[0]).payload;
  check('R49-2f-alt-merge-unseat',
    am1Out.alt_apply.length === 1 &&
    am1Out.alt_apply[0].unseated === true &&
    am1Out.alternates_seated.length === 0 &&
    am1Out.alternates_tried[0].result === 'NOT SEATED' &&
    /SEND-BACK TRANSPORT FAILURE/.test(am1Out.alt_apply[0].why) &&
    /\[AUDIT v39: ALTERNATE UNSEATED[\s\S]*SEND-BACK TRANSPORT FAILURE/.test(restoredBodyP.verdict_raw),
    `Alternate Merge 1 unseating: unseated=${am1Out.alt_apply[0].unseated}, seated=${am1Out.alternates_seated.length}, why=${am1Out.alt_apply[0].why.slice(0, 140)}`);

  // =========================================================================
  // SECTION 3: REV49-3 (L2C CR4 Unbound [L2] Tags 84 -> 0 + Non-Regression)
  // =========================================================================
  console.log('\n=== SECTION 3: REV49-3 (L2C CR4 [L2] Verse Binding) ===');

  function loadL2C(parts) {
    const refpSrc = rebuildMapEntry(parts, 'REFP');
    const l2cSrc = rebuildMapEntry(parts, 'L2C Build');
    const REFP = evalSlice(refpSrc, 'REFP', {});
    const L2C = evalSlice(l2cSrc, 'L2C', { REFP });
    return { REFP, L2C };
  }

  const baseL2 = loadL2C(baseParts);
  const candL2 = loadL2C(candParts);

  const b45763Cr4 = baseL2.L2C.tags([['DEFENDER', 'CR4', RUN45763_RES.defender_r4]]);
  const c45763Cr4 = candL2.L2C.tags([['DEFENDER', 'CR4', RUN45763_RES.defender_r4]]);
  const b45763Unb = b45763Cr4.filter(t => !t.verses || !t.verses.length).length;
  const c45763Unb = c45763Cr4.filter(t => !t.verses || !t.verses.length).length;

  check('R49-3a-45763-cr4', b45763Cr4.length === 122 && b45763Unb === 84 && c45763Cr4.length === 122 && c45763Unb === 0,
    `Run 45763 CR4 [L2] tags=${c45763Cr4.length}: base unbound=${b45763Unb} -> cand unbound=${c45763Unb}`);

  // Non-regression across ALL 8 rounds of Runs 45763, 45733, and 45685
  const roundCols = [
    ['DEFENDER', 'CR1', 'claude_r1'],
    ['CHALLENGER', 'DR1', 'engine_r1'],
    ['DEFENDER', 'CR2', 'claude_r2'],
    ['CHALLENGER', 'DR2', 'engine_r2'],
    ['DEFENDER', 'CR3', 'engine_r3'],
    ['CHALLENGER', 'DR3', 'challenger_r3'],
    ['DEFENDER', 'CR4', 'defender_r4'],
    ['CHALLENGER', 'DR4', 'challenger_r4'],
  ];
  let regCount = 0;
  const runSummary = [];
  for (const [label, resObj] of [['45763', RUN45763_RES], ['45733', RUN45733_RES], ['45685', RUN45685_RES]]) {
    let bTot = 0, cTot = 0;
    for (const [sd, rn, col] of roundCols) {
      const txt = String(resObj[col] || '');
      const bt = baseL2.L2C.tags([[sd, rn, txt]]);
      const ct = candL2.L2C.tags([[sd, rn, txt]]);
      const bu = bt.filter(t => !t.verses || !t.verses.length).length;
      const cu = ct.filter(t => !t.verses || !t.verses.length).length;
      bTot += bu;
      cTot += cu;
      if (cu > bu || ct.length !== bt.length) {
        regCount++;
        console.error(`  Regression on Run ${label} ${rn}: base=${bu}/${bt.length} cand=${cu}/${ct.length}`);
      }
    }
    runSummary.push(`Run ${label}: ${bTot}->${cTot}`);
  }
  const c45733Cr4Unb = candL2.L2C.tags([['DEFENDER', 'CR4', RUN45733_RES.defender_r4]]).filter(t => !t.verses || !t.verses.length).length;
  check('R49-3b-3runs-nonreg', regCount === 0 && c45733Cr4Unb === 0,
    `3-run (24-round) non-regression: regressions=${regCount}, Run 45733 CR4 unbound=${c45733Cr4Unb} (${runSummary.join('; ')})`);

  // V087-2 Adversarial controls
  const advCrossBlock = [
    'ANSWER: Matthew 1:18 -- D3 --',
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    '[L4] Inference citing Romans 1:3.',
    '',
    'ANSWER: Unheaded Note Without Verse',
    '[L2] synerchomai (G4905) orphan gloss without any verse in this block.',
  ].join('\n');
  const advCrossTags = candL2.L2C.tags([['DEFENDER', 'CR4', advCrossBlock]]);
  check('R49-3c-adv-no-cross-bleed', advCrossTags.length === 1 && advCrossTags[0].verses.length === 0,
    `Adversarial verse-less ANSWER header blocks cross-block bleed: verses=${JSON.stringify(advCrossTags[0].verses)}`);

  const advL4Stop = [
    '[L1] Matthew 1:18 "before they came together."',
    '',
    '[L4] Inference paragraph citing Romans 1:3.',
    '',
    '[L2] synerchomai (G4905) isolated after L4.',
  ].join('\n');
  const advL4Tags = candL2.L2C.tags([['DEFENDER', 'CR4', advL4Stop]]);
  // Note: blockAt's fallback looks back 1 paragraph when blk has no refs; verify it doesn't cross L4 into Matthew 1:18 via __run336
  // Specifically test an orphan [L2] with TWO non-verse paragraphs separating it from [L1] and [L4]:
  const advL4TwoPara = [
    '[L1] Matthew 1:18 "before they came together."',
    '',
    '[L4] Inference paragraph without verse reference.',
    '',
    'Plain prose separator with no verse.',
    '',
    '[L2] synerchomai (G4905) isolated far after L4.',
  ].join('\n');
  const advL4TwoTags = candL2.L2C.tags([['DEFENDER', 'CR4', advL4TwoPara]]);
  check('R49-3d-adv-l4-stop', advL4TwoTags.length === 1 && advL4TwoTags[0].verses.length === 0 &&
    !advL4Tags[0].verses.includes('Matthew 1:18'),
    `Adversarial [L4] stops __run336 lookback: twoPara=${JSON.stringify(advL4TwoTags[0].verses)}, afterL4=${JSON.stringify(advL4Tags[0].verses)}`);

  const advPsalm = [
    'ANSWER: Psalm 132:11 -- D1 --',
    '[L1] Psalm 132:11 "Of the fruit of thy body will I set upon thy throne."',
    '',
    '[L2] peri (H6529) fruit.',
  ].join('\n');
  const advPsalmTags = candL2.L2C.tags([['DEFENDER', 'CR4', advPsalm]]);
  check('R49-3e-adv-psalm', advPsalmTags.length === 1 && advPsalmTags[0].verses.length >= 1,
    `Adversarial singular Psalm 132:11 binds: ${JSON.stringify(advPsalmTags[0].verses)}`);

  const advSibling = [
    '[L1] Luke 3:23 "being (as was supposed) the son of Joseph"',
    '',
    '[L2] nomizo (G3543) to practice, deem.',
    '',
    '[L2] huios (G5207) a son.',
    '',
    '[L2] pater (G3962) father.',
  ].join('\n');
  const advSibTags = candL2.L2C.tags([['DEFENDER', 'CR4', advSibling]]);
  check('R49-3f-sibling-l2', advSibTags.length === 3 && advSibTags.every(t => t.verses.includes('Luke 3:23')),
    `3 sibling blank-line-separated [L2] paragraphs all bind to Luke 3:23: ${advSibTags.map(t => t.verses.join(',')).join(' | ')}`);

  const d4Code = candMain.nodes.find(n => n.name === 'D4 Build').parameters.jsCode;
  check('R49-3g-d4build', d4Code.includes('Include the verse reference on each [L2] line as well'),
    'D4 Build L270 carries [L2] verse-reference prompt reminder');

  // Verify L2C Citation Scan MAP consumer ALSO binds Run 45763 CR4 (0 unbound) and blocks cross-bleed
  const citL2C = evalSlice(rebuildMapEntry(candParts, 'L2C Citation Scan'), 'L2C', { REFP: candL2.REFP });
  const citCr4Unb = citL2C.tags([['DEFENDER', 'CR4', RUN45763_RES.defender_r4]]).filter(t => !t.verses || !t.verses.length).length;
  const citCrossUnb = citL2C.tags([['DEFENDER', 'CR4', advCrossBlock]]);
  check('R49-3h-l2c-citscan', citCr4Unb === 0 && citCrossUnb.length === 1 && citCrossUnb[0].verses.length === 0,
    `L2C Citation Scan consumer: Run 45763 CR4 unbound=${citCr4Unb}, cross-block bleed=${JSON.stringify(citCrossUnb[0].verses)}`);

  // =========================================================================
  // SECTION 4: REV49-4 (Same-Verdict E-ANS DISAGREE Suppression)
  // =========================================================================
  console.log('\n=== SECTION 4: REV49-4 (Same-Verdict E-ANS Suppression) ===');

  function runEAnsFilter(parts, inputRows) {
    const src = rebuildMapEntry(parts, 'Judge Enforcer Record');
    const start = src.indexOf('const __eawBlk={};');
    const end = src.indexOf('function eahHoldWhy(');
    const snippet = src.slice(start, end);
    const rows = JSON.parse(JSON.stringify(inputRows));
    evalSlice(snippet, 'rows', {
      B: [],
      rows,
      EAW_STATUS: 'LIVE',
      eawHoldWhy: () => null,
    });
    return rows;
  }

  const baseEnfOut = runEAnsFilter(baseParts, RUN45763_ENF);
  const candEnfOut = runEAnsFilter(candParts, RUN45763_ENF);

  const baseDis = baseEnfOut.filter(r => r.rule === 'E-ANS' && /^ENFORCER DISAGREE/.test(r.cure_reason || ''));
  const candDis = candEnfOut.filter(r => r.rule === 'E-ANS' && /^ENFORCER DISAGREE/.test(r.cure_reason || ''));
  const candHeld = candEnfOut.filter(r => r.rule === 'E-ANS' && /^ENFORCER HELD \(same-verdict E-ANS/.test(r.cure_reason || ''));
  const nonEAnsDiff = candEnfOut.filter((r, i) => r.rule !== 'E-ANS' && r.cure_reason !== baseEnfOut[i].cure_reason).length;

  const heldMeets = candHeld.filter(r => /already graded MEETS\)/.test(r.cure_reason)).length;
  const heldMisses = candHeld.filter(r => /already graded MISSES\)/.test(r.cure_reason)).length;
  const keptIds = candDis.map(r => r.id).sort((a, b) => a - b);
  const expectedKeptIds = [70539, 70554, 70590, 70605, 70607, 71057, 71074];
  const grokBaseDis = baseDis.filter(r => r.seat === 'grok').length;
  const grokCandDis = candDis.filter(r => r.seat === 'grok').length;

  check('R49-4a-45763-exact',
    baseDis.length === 124 && candHeld.length === 117 && candDis.length === 7 &&
    heldMeets === 116 && heldMisses === 1 &&
    JSON.stringify(keptIds) === JSON.stringify(expectedKeptIds) &&
    nonEAnsDiff === 0,
    `Run 45763 E-ANS: base=${baseDis.length} -> held=${candHeld.length} (${heldMeets} MEETS + ${heldMisses} MISSES), kept=${candDis.length} ids=${JSON.stringify(keptIds)}, non-E-ANS touched=${nonEAnsDiff}`);
  check('R49-4b-grok-cap', grokBaseDis === 62 && grokCandDis === 0,
    `grok E-ANS DISAGREE: ${grokBaseDis} -> ${grokCandDis} (total send-back 94 -> 32 <= 60 cap, 23 -> 0 NOT SENT)`);

  // Adversarial controls for FAILS normalization and parenthetical trailing punctuation
  const advEAnsRows = [
    { id: 1, rule: 'E-ANS', flagged_line: 'ANSWER CHECK: Matt 1:18 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- FAILS (Commitment 3) -- "z"', cure_reason: 'ENFORCER DISAGREE (right: MISSES): reasoning' },
    { id: 2, rule: 'E-ANS', flagged_line: 'ANSWER CHECK: Matt 1:25 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- FAILS (Commitment 3) -- "z"', cure_reason: 'ENFORCER DISAGREE (right: MEETS): reasoning' },
    { id: 3, rule: 'E-ANS', flagged_line: 'ANSWER CHECK: Rom 1:3 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS -- "z"', cure_reason: 'ENFORCER DISAGREE (right: MISSES): reasoning' },
  ];
  const advEAnsRes = runEAnsFilter(candParts, advEAnsRows);
  check('R49-4c-adv-fails',
    /^ENFORCER HELD \(same-verdict E-ANS.*MISSES\)/.test(advEAnsRes[0].cure_reason) &&
    /^ENFORCER DISAGREE/.test(advEAnsRes[1].cure_reason) &&
    /^ENFORCER DISAGREE/.test(advEAnsRes[2].cure_reason),
    'Adversarial FAILS(Commitment)->MISSES suppressed; FAILS->MEETS & MEETS->MISSES preserved');

  // =========================================================================
  // SECTION 5: REV49-5 (Oracle Prompt Hardening + Rulings 382/383 Isolation)
  // =========================================================================
  console.log('\n=== SECTION 5: REV49-5 (Oracle Prompt Hardening & Rulings 382/383) ===');

  const baseIwg = baseMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;
  const candIwg = candMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;

  function evalIwg(code) {
    const cut = code.indexOf('const dsys=');
    const head = code.slice(0, cut);
    const tail = `const dsys=build('DEFENDER',S.defender,S.dpos)+PROVE+__BARRED;\nconst csys=build('CHALLENGER',S.challenger,S.cpos)+PROVE+__BARRED;\nreturn { dsys, csys };`;
    const S = {
      dpos: 'posA',
      cpos: 'posB',
      defender: { profile: 'oracle' },
      challenger: { profile: 'plain' },
    };
    const R = { gt: '\nGUARD_TEXT', tt: '\nTENSION_TEXT' };
    // Run inside a context with minimal stubs for earlier variables
    const lines = code.split('\n');
    const l25 = lines.slice(24, 43).join('\n');
    return evalSlice(l25, '{ dsys, csys }', {
      S,
      R,
      __PROVE9: 'PROVE9',
      __ORACLE9: 'ORACLE9',
      rcSection: 'RC',
    });
  }

  const basePrompts = evalIwg(baseIwg);
  const candPrompts = evalIwg(candIwg);

  check('R49-5a-oracle-directives',
    candPrompts.dsys.includes('Hebrews 7:14 paired with Numbers 1:2, 18') &&
    candPrompts.dsys.includes('Commitment 6 VOID rulings') &&
    candPrompts.dsys.includes('in every round (CR1 through CR4), quote Matthew 1:20') &&
    candPrompts.dsys.includes('inline inside your ANSWER: Matthew 1:23 block as well as ANSWER: Isaiah 7:14') &&
    candPrompts.dsys.includes('0 of 32 KJV rows render synerchomai conjugally') &&
    candPrompts.dsys.includes('1 Corinthians 11:34, and 1 Corinthians 14:26') &&
    candPrompts.dsys.includes('NEVER silently trim it with "..."'),
    'All 4 REV49-5 hardening directives verified inside Oracle defender dsys');
  check('R49-5b-csys-untouched', basePrompts.csys === candPrompts.csys,
    'Challenger prompt csys is 100% byte-for-byte identical (Rulings 382/383 isolation)');

  // =========================================================================
  // SECTION 6: REV49-6 (Panel Build ASK 517 Alignment + pkgRCD Compound Sync)
  // =========================================================================
  console.log('\n=== SECTION 6: REV49-6 (ASK 517 Alignment & pkgRCD Compound Heading Sync) ===');

  const stalePhrase = 'A side with any link graded BROKEN here cannot be SELF-SUPPORTED.';
  const staleHitsCand = candMain.nodes.filter(n => String((n.parameters || {}).jsCode || '').includes(stalePhrase)).map(n => n.name);
  const staleHitsBase = baseMain.nodes.filter(n => String((n.parameters || {}).jsCode || '').includes(stalePhrase)).map(n => n.name);
  check('R49-6a-zero-stale', staleHitsBase.length === 2 && staleHitsCand.length === 0,
    `Stale ASK 517 phrase across 508 nodes: base=${JSON.stringify(staleHitsBase)} -> cand=${JSON.stringify(staleHitsCand)}`);

  // Execute Panel Build L426..L444 in production rulebook mode AND verify L441 rep() anchor matches exactly 1 time
  const pbLines = candMain.nodes.find(n => n.name === 'Panel Build').parameters.jsCode.split('\n');
  const pbBlock = pbLines.slice(425, 444).join('\n');
  const pbSys = evalSlice(pbBlock, 'SYS', {
    NL: '\n',
    S: { rulebook: 'live' },
    RT: '',
    preCheckBlock: () => 'PRECHECK',
    F: { cr1: '', gr1: '', cr2: '', gr2: '', cr3: '', dr3: '', cr4: '', dr4: '' },
    __J3G: 'J3G',
    __R396F: 'R396F',
    __RPROVEN: 'RPROVEN',
    IG: { d_served: [], c_served: [], d_named: [], c_named: [] },
    SLC: () => 'SLC',
    KJVC: 'KJVC',
    L2CHK: 'L2CHK',
    LEDGER: 'LEDGER',
    G1DECL: '',
    G1CL: '',
  });
  const l441Line = pbLines[440];
  const l441Match = l441Line.match(/rep\('([^']+)'/);
  const l441Anchor = l441Match ? l441Match[1] : '';
  const l441AnchorCount = l441Anchor ? pbSys.split(l441Anchor).length - 1 : 0;
  check('R49-6b-panel-rep',
    pbSys.includes('Standing (SELF-SUPPORTED, PROP-DEPENDENT, COLLAPSED) follows the conceded/unexhibited count c alone (ASK 517, engine_manual section 8)') &&
    l441Anchor.includes('Standing (SELF-SUPPORTED, PROP-DEPENDENT, COLLAPSED) follows the conceded/unexhibited count c alone') &&
    l441AnchorCount === 1 &&
    !pbSys.includes(stalePhrase),
    `Panel Build SYS carries ASK 517 standing rule (0 stale) and L441 rep() anchor matches ${l441AnchorCount} time`);

  // 6c: pkgRCD compound heading sync replay on real qwen4max RULING -- D6 vs C6 and KEYSTONE D6
  const origD6Col = 'D6 vs C6 (Isaiah 7:14): DEFENDER LINK BROKEN -- the conclusion cannot take the sign -- POINT: P6 -- GROUND: [L1] Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"';
  const origKeyD6 = 'KEYSTONE: D6 -- BROKEN -- the last declared link is broken at D6 vs C6.';
  const origRulD6 = 'RULING -- D6 vs C6 and KEYSTONE D6 -- DEFENDER LINK BROKEN (Commitment 8)';
  const origAppD6 = 'APPLIED: the rule requires the chain to stand; so DEFENDER LINK BROKEN.';
  const origTextRcd = JSON.stringify({
    verdict_tag: 'BROKEN',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    reasoning: [
      'RESULT: CHALLENGER WINS -- broken at D6 vs C6.',
      'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
      origKeyD6,
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- none counted',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0 -- none counted',
      'COLLISION POINTS',
      origD6Col,
      origRulD6,
      'CLAIM: sign breaks D6.',
      'NAMED BY: "Behold, a virgin shall conceive" (Isaiah 7:14)',
      'RULE: Commitment 8 -- "test"',
      origAppD6,
    ].join('\n'),
  }, null, 2);
  const fRcd = {
    verdict_tag: 'BROKEN',
    defense_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
  };
  const sbItemsRcd = [
    {
      seat: 'qwen4max',
      sid: 'S13',
      rule: 'E-LAY',
      item: 'KEYSTONE D6',
      line: origKeyD6,
      ans: 'CHANGE',
      to: 'KEYSTONE: D6 -- STANDS -- the last declared link stands because D6 vs C6 flipped to CHALLENGER LINK BROKEN.',
      why: 'keystone stands',
    },
    {
      seat: 'qwen4max',
      sid: 'G2',
      rule: 'E-GATE',
      item: 'D6 vs C6',
      line: origD6Col,
      ans: 'CHANGE',
      to: 'D6 vs C6 (Isaiah 7:14): CHALLENGER LINK BROKEN (Commitment 3) -- the challenger link fails -- POINT: P6 -- GROUND: [L1] Romans 9:10 "when Rebecca also had conceived by one"',
      why: 'flipped to challenger link broken',
    },
  ];

  const baseRcdOut = baseGate.sbApply2024('qwen4max', origTextRcd, fRcd, sbItemsRcd, null);
  const candRcdOut = candGate.sbApply2024('qwen4max', origTextRcd, fRcd, sbItemsRcd, null);

  check('R49-6c-pkgrcd-base', baseRcdOut && baseRcdOut.text.includes(origRulD6),
    'Base pkgRCD leaves compound card "RULING -- D6 vs C6 and KEYSTONE D6 -- DEFENDER LINK BROKEN" stale');
  check('R49-6c-pkgrcd-cand',
    candRcdOut &&
    !candRcdOut.text.includes(origRulD6) &&
    /RULING -- D6 vs C6 and KEYSTONE D6 -- STANDS \(derived by the engine from KEYSTONE D6 STANDS/.test(candRcdOut.text) &&
    /APPLIED: derived by the engine after the ruling for D6 vs C6 and KEYSTONE D6 updated to STANDS.*so STANDS\./.test(candRcdOut.text),
    'Candidate pkgRCD syncs compound card to STANDS AND syncs APPLIED line via 6.4e-6');

  // Negative control: if D6 vs C6 stays DEFENDER LINK BROKEN, compound card MUST NOT sync to STANDS
  const sbItemsRcdNeg = [sbItemsRcd[0]]; // only KEYSTONE flips, D6 vs C6 still DEFENDER LINK BROKEN
  const candRcdNeg = candGate.sbApply2024('qwen4max', origTextRcd, fRcd, sbItemsRcdNeg, null);
  check('R49-6d-pkgrcd-neg', candRcdNeg && candRcdNeg.text.includes(origRulD6),
    'Negative control (D6 vs C6 remains DEFENDER LINK BROKEN): compound card NOT synced to STANDS');

  // =========================================================================
  // SECTION 7: REV49-7 (Direct LLM Call Gemini Prefix Stability Audit)
  // =========================================================================
  console.log('\n=== SECTION 7: REV49-7 (Direct LLM Call Prefix Audit) ===');

  const pdrCode = candDirect.nodes.find(n => n.name === 'Prepare Direct Request').parameters.jsCode;
  const pdrCut = pdrCode.indexOf('const ORDER = [');
  const sanitizeRequest = evalSlice(pdrCode.slice(0, pdrCut), 'sanitizeRequest', {});

  const call1Body = {
    systemInstruction: { parts: [{ text: 'RULEBOOK_SYS' }] },
    contents: [
      { role: 'user', parts: [{ text: 'POSTURE' }] },
      { role: 'model', parts: [{ text: 'I ACCEPT' }] },
      { role: 'user', parts: [{ text: 'TRANSCRIPT_113K' }] },
    ],
    generationConfig: { maxOutputTokens: 32000, temperature: 0 },
  };
  const call2Body = {
    ...call1Body,
    contents: call1Body.contents.concat([
      { role: 'model', parts: [{ text: 'JUDGMENT_JSON' }] },
      { role: 'user', parts: [{ text: 'CURE_ASK' }] },
    ]),
  };
  const r1 = sanitizeRequest({ fam: 'gemini', model: 'gemini-4-argon', body: call1Body, stage: 'alt_judge' });
  const r2 = sanitizeRequest({ fam: 'gemini', model: 'gemini-4-argon', body: call2Body, stage: 'alt_cure' });
  check('R49-7a-prefix-identity',
    JSON.stringify(r1.req_body.systemInstruction) === JSON.stringify(r2.req_body.systemInstruction) &&
    JSON.stringify(r1.req_body.contents) === JSON.stringify(r2.req_body.contents.slice(0, 3)),
    'Prepare Direct Request preserves byte-identical systemInstruction & contents prefix across Call 1 -> Cure (confirming cr=0 is not a prefix bug)');
  check('R49-7b-manifest-audit',
    manifest.rev49_7_gemini_cache_audit && manifest.rev49_7_gemini_cache_audit.status === 'AUDITED_AND_DEFERRED_PER_CONTINGENCY',
    'REV49-7 audit & 16-node topology preservation recorded cleanly in manifest.json');

  console.log(`\n=== SUMMARY: ${PASS} PASS, ${FAIL} FAIL ===`);
  if (FAIL > 0) {
    console.error('FAILURES:\n  - ' + FAILURES.join('\n  - '));
    process.exit(1);
  }
}

main().catch(err => {
  console.error('UNCAUGHT ERROR:', err && err.stack || err);
  process.exit(1);
});
