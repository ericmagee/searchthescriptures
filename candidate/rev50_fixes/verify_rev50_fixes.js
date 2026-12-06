#!/usr/bin/env node
'use strict';
/**
 * Comprehensive Offline VM + Stored-Run Replay Verifier for Revision 50 (REV50-1..REV50-6).
 *
 * Rebuilds REAL production functions straight from:
 *   - Base Main Rev 49:      live_snapshots/wf_main_rev49_readback.json
 *   - Candidate Main Rev 50: candidate/rev50_fixes/wf_main_rev50_fixes.json
 *
 * Executes side-by-side Base vs Candidate checks against REAL stored Run 45808
 * and Run 45763 artifacts plus positive, negative, and adversarial controls.
 * Strictly read-only & offline. Exits 0 iff 0 failures.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = __dirname;
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev49_readback.json');
const CAND_MAIN_PATH = path.join(OUT, 'wf_main_rev50_fixes.json');
const MANIFEST_PATH = path.join(OUT, 'manifest.json');

const RUN45808_RES = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45808_result.json'), 'utf8'));
const RUN45808_ENF = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45808_enforcer.json'), 'utf8'));
const RUN45808_JUDG = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45808_judgments.json'), 'utf8'));
const RUN45763_RES = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45763_result.json'), 'utf8'));
const RUN45763_ENF = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45763_enforcer.json'), 'utf8'));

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

function evalSlice(src, exportExpr, extraCtx) {
  const sandbox = Object.assign({
    console, Date, Math, JSON, RegExp, Array, Object, String, Number, Boolean,
    Set, Map, Error, parseInt, parseFloat, isNaN, isFinite,
    encodeURIComponent, decodeURIComponent,
  }, extraCtx || {});
  return vm.runInNewContext(`(function(){\n${src}\nreturn (${exportExpr});\n})()`, sandbox);
}

function extractReasoning(verdictRaw) {
  const s = String(verdictRaw || '');
  const a = s.indexOf('{');
  if (a < 0) return s;
  let d = 0, q = false, b = -1;
  for (let i = a; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === '"') q = false; continue; }
    if (c === '"') q = true;
    else if (c === '{') d++;
    else if (c === '}' && --d === 0) { b = i + 1; break; }
  }
  if (b < 0) return s;
  try { return JSON.parse(s.slice(a, b)).reasoning || s; } catch (e) { return s; }
}

async function main() {
  const baseMain = loadWf(BASE_MAIN_PATH);
  const candMain = loadWf(CAND_MAIN_PATH);
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  const baseParts = getLibParts(baseMain);
  const candParts = getLibParts(candMain);

  // =========================================================================
  // SECTION 0: STRUCTURAL, HYGIENE & RULINGS 382/383 INVARIANTS
  // =========================================================================
  console.log('=== SECTION 0: STRUCTURAL, HYGIENE & RULINGS 382/383 INVARIANTS ===');
  check('S0-1', candMain.nodes.length === 508 && candParts.lines.length === 3953,
    `nodes=${candMain.nodes.length}, lib_lines=${candParts.lines.length}`);
  check('S0-2', JSON.stringify(candMain.connections) === JSON.stringify(baseMain.connections),
    'Main connections 100% untouched');
  check('S0-3',
    JSON.stringify(manifest.main.candidate.nodes_changed) === JSON.stringify(['Assume Check Build', 'Init with Guards', 'Shared Library']),
    `nodes_changed=${JSON.stringify(manifest.main.candidate.nodes_changed)}`);
  check('S0-4',
    Object.keys(manifest.main.atomic_package_reverts).length === 6 &&
    Object.values(manifest.main.atomic_package_reverts).every(x => x.isolated_repack_ok && x.roundtrip_base_canon_match),
    'All 6 atomic per-package revert manifests built and roundtrip-verified (6 -> 0)');

  // Rulings 382/383: Run Init with Guards in VM on both Base and Candidate and verify csys byte-identical
  function runInitWithGuards(wf) {
    const code = wf.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;
    const lines = code.split('\n');
    const l25 = lines.slice(24, 43).join('\n');
    return evalSlice(l25, '{ dsys, csys }', {
      S: {
        dpos: 'YES, Christ had a biological father',
        cpos: 'NO, Christ had no biological father',
        defender: { profile: 'oracle' },
        challenger: { profile: 'plain' },
      },
      R: { gt: '\nGUARD_TEXT', tt: '\nTENSION_TEXT' },
      __PROVE9: 'PROVE9',
      __ORACLE9: 'ORACLE9',
      rcSection: 'RC',
    });
  }
  const baseIwg = runInitWithGuards(baseMain);
  const candIwg = runInitWithGuards(candMain);
  check('S0-5-csys-r382-383', candIwg.csys === baseIwg.csys,
    `Challenger csys byte-identical (len=${candIwg.csys.length}, Rulings 382/383)`);
  check('S0-6-dsys-rev50-6',
    candIwg.dsys !== baseIwg.dsys &&
    candIwg.dsys.includes("echoing the opponent's Matthew 1:20 snippet") &&
    candIwg.dsys.includes('Luke 1:41 is "the babe leaped in her womb"') &&
    candIwg.dsys.includes('Luke 3:27'),
    'Defender dsys carries REV50-6 Matthew 1:20 CR2, Luke 1:41/42, and CR4 zero-new-verse clauses');

  // =========================================================================
  // SECTION 1: REV50-1 (NEW-45808-A: vp4Quotes, vp524Verses, bnsRefuse2024, dedup, GATE KEEP)
  // =========================================================================
  console.log('\n=== SECTION 1: REV50-1 (NEW-45808-A) ===');

  function loadAcbHelpers(wf) {
    const code = wf.nodes.find(n => n.name === 'Assume Check Build').parameters.jsCode;
    // Extract pure helper functions vp4Block, vp4Quotes, vp524Verses, VP4N0 by slicing after vp524Verses/VP4N0
    const lines = code.split('\n');
    const helperSrc = [
      lines[2], // VP4_STOP
      lines[5], // vp4Block L6
      lines[6], // vp4Block L7
      lines[7], // vp4Quotes L8
      lines[26], // vp524Verses L27
      lines[27], // vp524Verses L28
      lines[28], // VP4N0 L29
    ].join('\n');
    return evalSlice(helperSrc, '{ vp4Block, vp4Quotes, vp524Verses, VP4N0 }');
  }

  function loadVp4Code(wf) {
    const code = wf.nodes.find(n => n.name === 'Assume Check Record').parameters.jsCode;
    const lines = code.split('\n');
    const src = lines.slice(52, 63).join('\n'); // VP4N..vp4Code
    return evalSlice(src, '{ vp4Code, vp4Names }');
  }

  const baseAcb = loadAcbHelpers(baseMain);
  const candAcb = loadAcbHelpers(candMain);
  const acrFns = loadVp4Code(candMain);

  const dr3_45808 = RUN45808_RES.challenger_r3;
  const cr3_45808 = RUN45808_RES.engine_r3;

  const baseDr3Counts = [1, 2, 3, 4, 5, 6].map(k => baseAcb.vp4Quotes(baseAcb.vp4Block(dr3_45808, k, k)).length);
  const candDr3Counts = [1, 2, 3, 4, 5, 6].map(k => candAcb.vp4Quotes(candAcb.vp4Block(dr3_45808, k, k)).length);
  check('R50-1a-dr3-quotes',
    baseDr3Counts.every(n => n === 0) && candDr3Counts.every(n => n > 0),
    `Run 45808 DR3 LINK 1..6 vp4Quotes counts: base=${JSON.stringify(baseDr3Counts)}, cand=${JSON.stringify(candDr3Counts)}`);

  // Run vp4Code on REAL Run 45808 #71349, #71350 (C3) and #71353 (C5)
  const dr3Blk3 = candAcb.vp4Block(dr3_45808, 3, 3);
  const dr3Blk5 = candAcb.vp4Block(dr3_45808, 5, 5);
  const baseC3F1 = acrFns.vp4Code("Mary's present-state words cover the begetting", baseAcb.vp4Quotes(dr3Blk3));
  const candC3F1 = acrFns.vp4Code("Mary's present-state words cover the begetting", candAcb.vp4Quotes(dr3Blk3));
  const baseC3F2 = acrFns.vp4Code("Joseph's bounded abstinence covers the begetting", baseAcb.vp4Quotes(dr3Blk3));
  const candC3F2 = acrFns.vp4Code("Joseph's bounded abstinence covers the begetting", candAcb.vp4Quotes(dr3Blk3));
  const candC5F1 = acrFns.vp4Code('Mary is of the house or seed of David', candAcb.vp4Quotes(dr3Blk5));

  check('R50-1b-c3-facts-live',
    baseC3F1.answer === 'NOT STATED' && candC3F1.answer === 'POSSIBLY STATED' &&
    baseC3F2.answer === 'NOT STATED' && candC3F2.answer === 'POSSIBLY STATED',
    `#71349: base=${baseC3F1.answer} -> cand=${candC3F1.answer}; #71350: base=${baseC3F2.answer} -> cand=${candC3F2.answer}`);
  check('R50-1c-c5-neg-still-caught',
    candC5F1.answer === 'NAMES SCATTERED',
    `Negative control #71353 ("Mary is of the house or seed of David"): cand=${candC5F1.answer} (remains BOTH NOT STATED!)`);

  const baseCaseChal = baseAcb.vp524Verses([RUN45808_RES.claude_r1, RUN45808_RES.claude_r2, dr3_45808]);
  const candCaseChal = candAcb.vp524Verses([RUN45808_RES.claude_r1, RUN45808_RES.claude_r2, dr3_45808]);
  check('R50-1d-vp524Verses',
    candCaseChal.length > baseCaseChal.length && candCaseChal.some(v => v.ref === 'Matthew 1:18' && /Mary was espoused to Joseph/i.test(v.w)),
    `vp524Verses Challenger rounds 1-3: base=${baseCaseChal.length} -> cand=${candCaseChal.length}`);

  // Negative controls on unquoted extraction
  const negBare = '[L1] Matthew 1:18\n[L3] Luke 1:34\n[L1] Matthew 1:18 proves Mary was of David\n[L1] Matthew 1:18 short text';
  check('R50-1e-neg-unquoted-filter',
    candAcb.vp4Quotes(negBare).length === 0 && candAcb.vp524Verses([negBare]).length === 0,
    `Negative control bare refs/meta-prose/fragments: vp4Quotes=${candAcb.vp4Quotes(negBare).length}, vp524Verses=${candAcb.vp524Verses([negBare]).length}`);

  // Load Gate functions (bnsRefuse2024, gateItems2024, gateCure2024, sbApply2024, B7, krulMatch, lbFoot, PTS506, WHL507, L2C, LAY, SCK624)
  function loadGateFns(parts, bnsFacts) {
    const src = rebuildMapEntry(parts, 'Gate Record');
    const cut = src.indexOf('const PB0=');
    const wrapped = src.slice(0, cut) + 'return { bnsRefuse2024, gateItems2024, gateCure2024, sbApply2024, B7, krulMatch, lbFoot, lbBlockText, PTS506, WHL507, L2C, LAY, SCK624 };\n' + src.slice(cut);
    return evalSlice(wrapped, 'null', {
      $: makeDollar({
        'Assume Check Record': { acx: { facts: bnsFacts || [] } },
        'Send Back Record': {},
        'Gate Build': [{ gate_skip: true }],
        'Close Enforcer Record': { cec: { confirmed: [] } },
        'Judge Contradiction Record': { jcc: { confirmed: [] } },
      }),
    });
  }

  function loadMergeFns(parts) {
    const src = rebuildMapEntry(parts, 'Alternate Merge Seat');
    const cut = src.indexOf('const bodies=PP.bodies.slice();');
    const wrapped = src.slice(0, cut) + 'return { krulCards, cureSet, cureCountHeld, cureRecompute, cureRewrite, cureVerdicts };\n' + src.slice(cut);
    return evalSlice(wrapped, 'null', {
      $: makeDollar({
        'Panel Cure Check': { bodies: [], summary: [] },
        'Init Seats': {},
        'Close Enforcer Record': { cec: { confirmed: [] } },
        'Judge Contradiction Record': { jcc: { confirmed: [] } },
      }),
    });
  }

  const c3BnsFacts = [
    { side: 'CHALLENGER', n: 3, link: 3, fact: "Mary's present-state words cover the begetting", names: ['Mary'], both_not_stated: true },
    { side: 'CHALLENGER', n: 3, link: 3, fact: "Joseph's bounded abstinence covers the begetting", names: ['Joseph'], both_not_stated: true },
    { side: 'CHALLENGER', n: 5, link: 5, fact: 'Mary is of the house or seed of David', names: ['Mary', 'David'], both_not_stated: true },
    { side: 'DEFENDER', n: 2, link: 2, fact: 'Joseph was born in Bethlehem of Judea', names: ['Joseph', 'Bethlehem'], both_not_stated: true },
  ];
  const baseGateBns = loadGateFns(baseParts, c3BnsFacts);
  const candGateBns = loadGateFns(candParts, c3BnsFacts);
  const baseMerge = loadMergeFns(baseParts);
  const candMerge = loadMergeFns(candParts);

  // Real qwen4max #71581 GATE CHANGE TO (stripped Luke 1:34 / Mary's present-state words)
  const row71581 = RUN45808_ENF.find(r => r.id === 71581);
  const qwenTo71581 = row71581.response_line.replace(/^GATE:\s*G1\s*\|\|\s*CHANGE TO:\s*/i, '').split(' || ')[0].trim();
  const baseBnsQwen = baseGateBns.bnsRefuse2024(qwenTo71581);
  const candBnsQwen = candGateBns.bnsRefuse2024(qwenTo71581);
  check('R50-1f-bns-qwen71581',
    !!baseBnsQwen && candBnsQwen === null,
    `qwen4max #71581 (stripped unstated fact): base=${baseBnsQwen ? 'REFUSED' : 'ALLOWED'} -> cand=${candBnsQwen === null ? 'ALLOWED' : 'REFUSED'}`);

  // Negative controls on bnsRefuse2024: STILL cites the BOTH NOT STATED fact -> MUST REFUSE!
  const badC3Line = 'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- Mary present-state words cover the begetting and exclude Joseph -- POINT: P3';
  const badC5Line = 'D1 vs C5 (Galatians 4:4): DEFENDER LINK BROKEN -- Mary is of the house and seed of David -- POINT: P1';
  const badD2Line = 'D2 vs C6 (Luke 2:48): STANDS -- Joseph was born in Bethlehem and is named father -- POINT: P2';
  const disclaimerLine = 'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- Matthew 1:18 dates conception before coming together, without assuming Mary present-state words cover the begetting -- POINT: P3';
  // Blocking Defect #2 adversarial regression: -- MEETS: followed by -- GROUND: or -- POINT: (no -- WHY IT FAILS:) MUST NOT swallow -- GROUND:
  const meetsGroundLine = 'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- breaks link -- MEETS: [CR3] "abstinence starts at taking" -- GROUND: Mary present-state words cover the begetting -- POINT: P3';
  const meetsPointLine = 'D1 vs C5 (Galatians 4:4): DEFENDER LINK BROKEN -- breaks link -- MEETS: [CR3] "seed of David" -- POINT: P1 -- GROUND: Mary is of the house and seed of David';
  check('R50-1g-bns-neg-and-disclaimer',
    !!candGateBns.bnsRefuse2024(badC3Line) &&
    !!candGateBns.bnsRefuse2024(badC5Line) &&
    !!candGateBns.bnsRefuse2024(badD2Line) &&
    !!candGateBns.bnsRefuse2024(meetsGroundLine) &&
    !!candGateBns.bnsRefuse2024(meetsPointLine) &&
    candGateBns.bnsRefuse2024(disclaimerLine) === null,
    'bnsRefuse2024 refuses C3/C5/D2 + MEETS+GROUND/POINT lines citing unstated fact and allows explicit disclaimer line');

  // R50-1h: Duplicate NOT APPLIED gate item deduplication (argon G1/G2 on D3 vs C3)
  const dupJudgeObj = {
    verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0, challenger_conceded_links: 0,
    reasoning: [
      'RESULT: CHALLENGER WINS -- D3 vs C3 breaks D3.',
      'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
      'KEYSTONE: D6 -- BROKEN -- D3 vs C3 breaks D3.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- none counted',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0 -- none counted',
      'COLLISION POINTS',
      badC3Line,
    ].join('\n'),
  };
  const dupRaw = JSON.stringify(dupJudgeObj, null, 2);
  const dupF = { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  const dupIts = [
    { sid: 'S2', rule: 'E-COL', ans: 'CHANGE', line: badC3Line, to: badC3Line + ' (rev 1)' },
    { sid: 'S16', rule: 'E-L2G', ans: 'CHANGE', line: badC3Line, to: badC3Line + ' (rev 2)' },
  ];
  const baseGI = baseGateBns.gateItems2024('argon', dupRaw, dupF, dupIts, { R: {} });
  const candGI = candGateBns.gateItems2024('argon', dupRaw, dupF, dupIts, { R: {} });
  const baseNa = baseGI.items.filter(x => x.kind === 'NOT APPLIED');
  const candNa = candGI.items.filter(x => x.kind === 'NOT APPLIED');
  check('R50-1h-gate-dedup',
    baseNa.length === 2 && candNa.length === 1 && candNa[0].src === 'E-APPLY S2, S16' && candNa[0].bns === true,
    `Duplicate NOT APPLIED on same line: base=${baseNa.length} items -> cand=${candNa.length} item (src="${candNa[0] && candNa[0].src}", bns=${candNa[0] && candNa[0].bns})`);

  // R50-1i: GATE KEEP loophole closed when retained original line rests on BOTH NOT STATED fact, preserved when original line is clean
  const baseKeepBad = baseGateBns.gateCure2024('sol', dupRaw, dupF, dupIts, [candNa[0]], 'GATE: G1 || KEEP || Keeping original broken line.', { R: {} });
  const candKeepBad = candGateBns.gateCure2024('sol', dupRaw, dupF, dupIts, [candNa[0]], 'GATE: G1 || KEEP || Keeping original broken line.', { R: {} });
  const cleanOrigLine = 'D3 vs C3 (Matthew 1:25): UNDERDETERMINED -- neither side stated it -- POINT: P3';
  const cleanObj = { ...dupJudgeObj, verdict_tag: 'HELD', reasoning: dupJudgeObj.reasoning.replace(badC3Line, cleanOrigLine) };
  const cleanRaw = JSON.stringify(cleanObj, null, 2);
  const cleanF = { ...dupF, verdict_tag: 'HELD' };
  const cleanIts = [{ sid: 'S2', rule: 'E-COL', ans: 'CHANGE', line: cleanOrigLine, to: badC3Line }];
  const candGIClean = candGateBns.gateItems2024('sol', cleanRaw, cleanF, cleanIts, { R: {} });
  const candKeepClean = candGateBns.gateCure2024('sol', cleanRaw, cleanF, cleanIts, candGIClean.items.filter(x => x.kind === 'NOT APPLIED'), 'GATE: G1 || KEEP || Keeping clean UNDERDETERMINED line.', { R: {} });
  check('R50-1i-gate-keep-bns',
    baseKeepBad.res[0].cured === true &&
    candKeepBad.res[0].cured === false &&
    /KEEP does not cure a pkgBNS item/.test(candKeepBad.res[0].why || '') &&
    candKeepClean.res[0].cured === true,
    `GATE KEEP on pkgBNS-violating original: base=${baseKeepBad.res[0].cured} -> cand=${candKeepBad.res[0].cured}; KEEP on clean UNDERDETERMINED original: cand=${candKeepClean.res[0].cured}`);

  // =========================================================================
  // SECTION 2: REV50-2 (NEW-45808-B: B7.parseAc / B7.chkTo -- MEETS: label fix)
  // =========================================================================
  console.log('\n=== SECTION 2: REV50-2 (NEW-45808-B) ===');

  const qwenAcRows = [71561, 71562, 71563].map(id => RUN45808_ENF.find(r => r.id === id));
  const qwenAcLines = qwenAcRows.map(r => r.response_line.replace(/^SENDBACK:\s*S\d+\s*\|\|\s*CHANGE TO:\s*/i, '').split(' || ')[0].trim());
  const qwenDoc = [
    'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED (Matthew 1:25); Premise 4: UNEXHIBITED (Matthew 1:20); Premise 6: UNEXHIBITED (Luke 1:27)',
    ...qwenAcLines,
  ].join('\n');
  const baseB7Scan = baseGateBns.B7.scan(qwenDoc, {});
  const candB7Scan = candGateBns.B7.scan(qwenDoc, {});
  check('R50-2a-qwen-b7-live',
    baseB7Scan.length === 3 && candB7Scan.length === 0,
    `Run 45808 qwen4max S12/S13/S14 (-- MISSES ... -- MEETS: [CR3]): base B7 fires=${baseB7Scan.length} -> cand=${candB7Scan.length}`);

  // Negative control: genuine -- MEETS (without colon) MUST STILL trigger B7!
  const realMeetsDoc = [
    'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (Matthew 1:25)',
    'ANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till bounds abstinence" -- ANSWER: "abstinence starts at taking" -- MEETS -- [L1] Matthew 1:25 "knew her not till"',
  ].join('\n');
  const candB7Real = candGateBns.B7.scan(realMeetsDoc, {});
  check('R50-2b-b7-neg-real-meets',
    candB7Real.length === 1 && candB7Real[0].side === 'DEFENDER' && candB7Real[0].n === 3,
    `Negative control genuine MEETS vs UNEXHIBITED: cand B7 fires=${candB7Real.length}`);

  // Test B7.cure with chkTo on qwen4max S12 CHANGE TO containing -- MEETS: [CR3]
  const fakeB7Item = { b7: { side: 'DEFENDER', n: 3, round: 'CR3', refs: ['matthew 1:25'], verses: 'Matthew 1:25' } };
  const baseB7Cure = baseGateBns.B7.cure(fakeB7Item, { ans: 'CHANGE', to: qwenAcLines[0] }, []);
  const candB7Cure = candGateBns.B7.cure(fakeB7Item, { ans: 'CHANGE', to: qwenAcLines[0] }, []);
  check('R50-2c-b7-chkTo',
    baseB7Cure.status === 'UNCURED' && candB7Cure.status === 'CURED',
    `B7.chkTo on qwen4max S12 CHANGE TO: base=${baseB7Cure.status} (${baseB7Cure.why}) -> cand=${candB7Cure.status} (${candB7Cure.why})`);

  // =========================================================================
  // SECTION 3: REV50-3 (NEW-45808-C: pkgRCD dual-side Premise 6 + K-RUL krulMatch)
  // =========================================================================
  console.log('\n=== SECTION 3: REV50-3 (NEW-45808-C) ===');

  const grokDualObj = {
    verdict_tag: 'HELD', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 3, challenger_conceded_links: 3,
    reasoning: [
      'RESULT: UNDERDETERMINED -- test',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS -- test',
      'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=3',
      'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED; Premise 4: UNEXHIBITED; Premise 6: UNEXHIBITED.',
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=3',
      'CHALLENGER CONCEDED LINKS: 3 -- Premise 1: UNEXHIBITED; Premise 2: UNEXHIBITED; Premise 6: UNEXHIBITED.',
      'COLLISION POINTS',
      'D6 vs C1 (Luke 1:27): UNDERDETERMINED -- test -- POINT: P6',
      'RULING -- Premise 3 -- UNEXHIBITED',
      'CLAIM: Premise 3 unanswered.',
      'NAMED BY: "knew her not till" ([CR3]).',
      'RULE: Commitment 5 -- "Silence is not neutral."',
      'APPLIED: Premise 3 is UNEXHIBITED.',
      'RULING -- Premise 6 -- UNEXHIBITED',
      'CLAIM: Premise 6 unanswered.',
      'NAMED BY: "a virgin espoused to a man whose name was Joseph" ([CR3] Luke 1:27).',
      'RULE: Commitment 5 -- "Silence is not neutral."',
      'APPLIED: the rule requires the fit to be in the rows; so UNEXHIBITED.',
      'RULING -- Challenger Premise 6 -- UNEXHIBITED',
      'CLAIM: Challenger Premise 6 unanswered.',
      'NAMED BY: "being (as was supposed) the son of Joseph" ([DR3] Luke 3:23).',
      'RULE: Commitment 5 -- "Silence is not neutral."',
      'APPLIED: Challenger Premise 6 is UNEXHIBITED.',
    ].join('\n'),
  };
  const grokDualRaw = JSON.stringify(grokDualObj, null, 2);
  const grokDualF = { verdict_tag: 'HELD', defense_standing: 'PROP-DEPENDENT', conceded_links: 3, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 3 };
  const grokDualIts = [
    { sid: 'S9', rule: 'E-LAY', ans: 'CHANGE', line: 'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED; Premise 4: UNEXHIBITED; Premise 6: UNEXHIBITED.', to: 'CONCEDED LINKS: 0 -- Premises 1, 2, 3, 4, 5 and 6 spared; none counted.' },
    { sid: 'S10', rule: 'E-LAY', ans: 'CHANGE', line: 'CHALLENGER CONCEDED LINKS: 3 -- Premise 1: UNEXHIBITED; Premise 2: UNEXHIBITED; Premise 6: UNEXHIBITED.', to: 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1, 2, 3, 4, 5 and 6 spared; none counted.' },
  ];
  const baseGrokRcd = baseGateBns.sbApply2024('grok', grokDualRaw, grokDualF, grokDualIts, {});
  const candGrokRcd = candGateBns.sbApply2024('grok', grokDualRaw, grokDualF, grokDualIts, {});
  const baseHasStaleP6 = /^RULING -- Premise 6 -- UNEXHIBITED$/m.test(baseGrokRcd.text);
  const candHasStaleP6 = /^RULING -- Premise 6 -- UNEXHIBITED$/m.test(candGrokRcd.text);
  const candSparedP6 = /^RULING -- Premise 6 -- SPARED \(derived by the engine/m.test(candGrokRcd.text);
  const candSparedCP6 = /^RULING -- Challenger Premise 6 -- SPARED \(derived by the engine/m.test(candGrokRcd.text);
  check('R50-3a-grok-p6-dual',
    baseHasStaleP6 && !candHasStaleP6 && candSparedP6 && candSparedCP6,
    `Dual-side Premise 6 spared: base stale P6=${baseHasStaleP6} -> cand stale P6=${candHasStaleP6}, P6 SPARED=${candSparedP6}, Challenger P6 SPARED=${candSparedCP6}`);

  // Negative control: ONLY Challenger spares Premise 6 (Defender still counts P6) -> bare Defender Premise 6 MUST NOT be spared!
  const chalOnlyIts = [grokDualIts[1]];
  const candChalOnly = candGateBns.sbApply2024('grok', grokDualRaw, grokDualF, chalOnlyIts, {});
  check('R50-3b-neg-chal-only',
    /^RULING -- Premise 6 -- UNEXHIBITED$/m.test(candChalOnly.text) &&
    /^RULING -- Challenger Premise 6 -- SPARED \(derived by the engine/m.test(candChalOnly.text),
    'Negative control (only Challenger spares P6, sibling present): bare Defender RULING Premise 6 stays UNEXHIBITED, Challenger Premise 6 SPARED');

  // Blocking Defect #3 adversarial regression: Challenger-only spare with NO sibling Challenger Premise 6 card, where bare Premise 6 has NAMED BY [CR3] -> MUST NOT spare Defender card!
  const noSibObj = {
    ...grokDualObj,
    reasoning: grokDualObj.reasoning.slice(0, grokDualObj.reasoning.indexOf('RULING -- Challenger Premise 6 -- UNEXHIBITED')).trim(),
  };
  const candNoSibChalOnly = candGateBns.sbApply2024('grok', JSON.stringify(noSibObj, null, 2), grokDualF, chalOnlyIts, {});
  check('R50-3d-neg-chal-only-no-sibling',
    /^RULING -- Premise 6 -- UNEXHIBITED$/m.test(candNoSibChalOnly.text) &&
    !/^RULING -- Premise 6 -- SPARED/m.test(candNoSibChalOnly.text),
    'Adversarial #1640-D3 (only Challenger spares P6, NO sibling Challenger card, NAMED BY [CR3]): bare Defender RULING Premise 6 stays UNEXHIBITED');

  // R50-3c: krulMatch on dual-side X.ps[6] = ['DEFENDER', 'CHALLENGER']
  const bareDefCard = candMerge.krulCards(grokDualObj.reasoning).find(c => /^Premise 6$/i.test(c.target.trim()));
  const krulCtx = { ps: { 6: ['DEFENDER', 'CHALLENGER'] } };
  check('R50-3c-krul-dual',
    baseGateBns.krulMatch(bareDefCard, 'DEFENDER premise 6', krulCtx) === false &&
    candGateBns.krulMatch(bareDefCard, 'DEFENDER premise 6', krulCtx) === true &&
    candGateBns.krulMatch(bareDefCard, 'CHALLENGER premise 6', krulCtx) === false,
    `krulMatch dual-side bare Premise 6: base(DEF)=false -> cand(DEF)=true, cand(CHL)=false`);

  // =========================================================================
  // SECTION 4: REV50-4 (NEW-45808-D: lbFoot unquoted [L1]/[L3] + BB-7417 TRIAL K-LB guard)
  // =========================================================================
  console.log('\n=== SECTION 4: REV50-4 (NEW-45808-D) ===');

  const baseKlb = Object.assign({}, baseGateBns, baseMerge);
  const candKlb = Object.assign({}, candGateBns, candMerge);

  const baseCr3K = [1, 2, 3, 4, 5, 6].map(j => baseKlb.lbFoot(baseKlb.lbBlockText(cr3_45808, j), false));
  const candCr3K = [1, 2, 3, 4, 5, 6].map(j => candKlb.lbFoot(candKlb.lbBlockText(cr3_45808, j), false));
  const baseDr3K = [1, 2, 3, 4, 5, 6].map(j => baseKlb.lbFoot(baseKlb.lbBlockText(dr3_45808, j), false));
  const candDr3K = [1, 2, 3, 4, 5, 6].map(j => candKlb.lbFoot(candKlb.lbBlockText(dr3_45808, j), false));
  const baseKlbFails = baseCr3K.filter(k => k.length < 2).length + baseDr3K.filter(k => k.length < 2).length;
  const candKlbFails = candCr3K.filter(k => k.length < 2).length + candDr3K.filter(k => k.length < 2).length;
  check('R50-4a-lbFoot-45808-live',
    baseKlbFails === 7 && candKlbFails === 0,
    `Run 45808 CR3+DR3 blocks with <2 layers: base=${baseKlbFails}/12 (CR3 L1 + DR3 L1..6) -> cand=${candKlbFails}/12`);

  // Negative controls on lbFoot (must still catch genuine floating blocks!)
  const floatL4Only = 'LINK 1: SUPPORTED --\n[L4] Therefore Joseph was not the father.';
  const floatBareRefs = 'LINK 1: SUPPORTED --\n[L1] Romans 1:3; Acts 2:30\n[L2] sperma (G4690, seed)\n[L4] Therefore seed is bodily.';
  const floatMetaProse = 'LINK 1: SUPPORTED --\n[L1] Romans 1:3 proves biological lineage clearly\n[L2] sperma (G4690, seed)\n[L4] Therefore seed is bodily.';
  const floatOneVerseOnly = 'LINK 1: SUPPORTED --\n[L1] Romans 1:3 Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;\n[L4] Therefore seed is bodily.';
  // Minor Fix #4 adversarial regressions: mixed-case same verse & paraphrase verbs (says/gives/states)
  const floatMixedCase = 'LINK 1: SUPPORTED --\n[L1] Matthew 1:18 Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph.\n[L3] MATTHEW 1:18 Now the birth of Jesus Christ was on this wise: before they came together.\n[L4] Same verse repeated in caps.';
  const floatSaysPara = 'LINK 1: SUPPORTED --\n[L1] Matthew 1:18 says that Mary was espoused before they came together\n[L2] synerchomai (G4905, to come together)\n[L4] Paraphrase only.';
  check('R50-4b-lbFoot-neg-controls',
    candKlb.lbFoot(floatL4Only, false).length === 0 &&
    candKlb.lbFoot(floatBareRefs, false).length === 1 &&
    candKlb.lbFoot(floatMetaProse, false).length === 1 &&
    candKlb.lbFoot(floatOneVerseOnly, false).length === 1 &&
    candKlb.lbFoot(floatMixedCase, false).length === 1 &&
    candKlb.lbFoot(floatSaysPara, false).length === 1,
    'Negative controls: L4-only=0, bare-refs+L2=1, meta-prose+L2=1, single-L1=1, mixed-case-same-verse=1, says-paraphrase+L2=1 (all <2 layers!)');

  // R50-4c: BB-7417 TRIAL K-LB must NOT block cureSet / cureCountHeld, while LIVE K-G1 MUST still block!
  const grokCureReply = { ok: true, text: 'CORRECTED COUNT: DEFENDER 0\nCORRECTED STANDING: DEFENDER SELF-SUPPORTED' };
  const vTrialKlb = [
    { rule: 'K-G1', side: 'DEFENDER', link: 'D3 vs C3', status: 'CURED', why: 'regraded' },
    { rule: 'K-LB', side: 'DEFENDER', link: 'DEFENDER premise 1', status: 'UNCURED', why: 'TRIAL' },
  ];
  const vLiveUncured = [
    { rule: 'K-G1', side: 'DEFENDER', link: 'D3 vs C3', status: 'UNCURED', why: 'still broken' },
  ];
  const baseCs = baseKlb.cureSet(grokCureReply, vTrialKlb);
  const candCs = candKlb.cureSet(grokCureReply, vTrialKlb);
  const baseCh = baseKlb.cureCountHeld(grokCureReply, vTrialKlb, baseCs, 'grok');
  const candCh = candKlb.cureCountHeld(grokCureReply, vTrialKlb, candCs, 'grok');
  const candCsLiveNeg = candKlb.cureSet(grokCureReply, vLiveUncured);
  const candChLiveNeg = candKlb.cureCountHeld(grokCureReply, vLiveUncured, candCsLiveNeg, 'grok');
  check('R50-4c-bb7417-trial-klb',
    baseCs === null && baseCh.length === 1 &&
    candCs && candCs.DEFENDER && candCs.DEFENDER.n === 0 && candCh.length === 0 &&
    candCsLiveNeg === null && candChLiveNeg.length === 1,
    `BB-7417 on TRIAL K-LB: base blocked (cs=null, held=${baseCh.length}) -> cand applied (cs.DEF.n=${candCs && candCs.DEFENDER && candCs.DEFENDER.n}, held=${candCh.length}); LIVE K-G1 UNCURED still blocked (held=${candChLiveNeg.length})`);

  // =========================================================================
  // SECTION 5: REV50-5 (NEW-45808-E: chatgpt 1350 POINT, WHICH HOLDS, opening prose, 6.4e-7 APPLIED, L2C ASCII)
  // =========================================================================
  console.log('\n=== SECTION 5: REV50-5 (NEW-45808-E) ===');

  const cgPreCureObj = {
    verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0, challenger_conceded_links: 1,
    reasoning: [
      'BROKEN (Commitment 3). [L1] Matthew 1:25 and [L3] Matthew 1:18 place the stated abstinence against the asserted knowing.',
      'POINTS AT ISSUE',
      'P3: D3 vs C3 -- DEFENDER: "Joseph knew Mary." ([L1] Matthew 1:25) -- CHALLENGER: "Abstinence covers birth." ([L1] Matthew 1:25) -- AT ISSUE: "Does abstinence exclude knowing?"',
      'P6: D6 vs C1 -- DEFENDER: "Joseph is biological father." ([L1] Luke 1:27) -- CHALLENGER: "Virgin before coming together." ([L1] Matthew 1:18) -- AT ISSUE: "Which holds?"',
      'WHOLE POSITIONS',
      'DEFENDER\'S POSITION: "Davidic bodily seed identifies Joseph." -- RESTS ON: [L1] Romans 1:3.',
      'CHALLENGER\'S POSITION: "Conceived of the Holy Ghost while virgin." -- RESTS ON: [L1] Matthew 1:18.',
      'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "Abstinence defeats knowing." -- FROM: [L1] Matthew 1:25 -- MEETS: [CR3] "places knowing in espousal" -- WHY IT FAILS: contradicts Matthew 1:25.',
      'RESULT: UNDERDETERMINED -- test',
      'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
      'KEYSTONE: D6 -- STANDS -- test',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- none counted',
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED',
      'COLLISION POINTS',
      'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- abstinence excludes knowing -- POINT: P3 -- GROUND: [L1] Matthew 1:25 "knew her not till"',
      'D6 vs C1 (Matthew 1:18): UNDERDETERMINED -- test -- POINT: P6',
    ].join('\n'),
  };
  const cgPreCureRaw = JSON.stringify(cgPreCureObj, null, 2);
  // Simulate post-cureCorrected F0 where verdict_tag was ALREADY mutated to HELD (the exact chatgpt 1350 path!)
  const cgF0PostCc = { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  const row71697 = RUN45808_ENF.find(r => r.id === 71697);
  const cgCureReply = {
    ok: true,
    text: row71697.full_reply,
  };
  const cgItems = [{ rule: 'K-SU', link: 'SENTENCE D3 vs C3', pair: 'D3 vs C3', line: row71697.flagged_line }];
  const cgV = [{ rule: 'K-SU', link: 'SENTENCE D3 vs C3', pair: 'D3 vs C3', status: 'CURED', why: 'retracted: the reply withdraws its line on D3 vs C3' }];

  const baseRc = baseKlb.cureRecompute('chatgpt', cgPreCureObj.reasoning, cgF0PostCc, cgItems, cgV, cgCureReply);
  const candRc = candKlb.cureRecompute('chatgpt', cgPreCureObj.reasoning, cgF0PostCc, cgItems, cgV, cgCureReply);
  const baseRewritten = baseKlb.cureRewrite(cgPreCureRaw, true, baseRc, 'chatgpt', cgF0PostCc);
  const candRewritten = candKlb.cureRewrite(cgPreCureRaw, true, candRc, 'chatgpt', cgF0PostCc);
  const baseRsn = extractReasoning(baseRewritten);
  const candRsn = extractReasoning(candRewritten);

  const basePtsFaults = baseKlb.PTS506.faults(baseRsn);
  const candPtsFaults = candKlb.PTS506.faults(candRsn);
  check('R50-5a-retract-point-preserve',
    basePtsFaults.length === 2 && candPtsFaults.length === 0,
    `PTS506 faults after synthetic retraction: base=${basePtsFaults.length} (#71739/#71740) -> cand=${candPtsFaults.length}`);

  const baseWhlFaults = baseKlb.WHL507.faults(baseRsn, 'HELD');
  const candWhlFaults = candKlb.WHL507.faults(candRsn, 'HELD');
  const candSckWhl = candKlb.SCK624.whl(candRsn, 'HELD');
  check('R50-5b-which-holds-sync',
    baseWhlFaults.length === 1 && candWhlFaults.length === 0 && candSckWhl.length === 0,
    `WHL507 faults after cure flip BROKEN->HELD: base=${baseWhlFaults.length} (#71741) -> cand=${candWhlFaults.length}; SCK624 WHL=${candSckWhl.length}`);

  check('R50-5c-opening-prose-sync',
    /^BROKEN \(Commitment 3\)/m.test(baseRsn) &&
    !/^BROKEN \(Commitment 3\)/m.test(candRsn) &&
    /^VERDICT SUMMARY: HELD \(superseded original broken summary after recompute/m.test(candRsn),
    'Opening BROKEN summary prose superseded even after cureCorrected pre-mutated F0.verdict_tag');

  // Minor Fix #5 adversarial regression: CONTRADICTIONS: NONE FOUND preceding BROKEN opening summary (Run 45763 Judge 1349 shape)
  const cgContraPreObj = { ...cgPreCureObj, reasoning: 'CONTRADICTIONS: NONE FOUND\n' + cgPreCureObj.reasoning };
  const candContraRewritten = candKlb.cureRewrite(JSON.stringify(cgContraPreObj, null, 2), true, candRc, 'chatgpt', cgF0PostCc);
  const candContraRsn = extractReasoning(candContraRewritten);
  check('R50-5c2-opening-prose-after-contradictions',
    /^CONTRADICTIONS: NONE FOUND\nVERDICT SUMMARY: HELD \(superseded original broken summary after recompute/m.test(candContraRsn),
    'Adversarial #1640-M5 (CONTRADICTIONS: NONE FOUND before BROKEN summary): opening summary superseded cleanly');

  // R50-5d: pkgRCD 6.4e-7 APPLIED: pair sync on chatgpt 1350 RULING -- D6 -- STANDS
  const cgRulObj = {
    verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0, challenger_conceded_links: 1,
    reasoning: [
      'RESULT: DEFENDER WINS -- test',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS -- test',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- none counted',
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED',
      'COLLISION POINTS',
      'D6 vs C1 (Matthew 1:18): UNDERDETERMINED -- test -- POINT: P6',
      'RULING -- D6 -- STANDS',
      'CLAIM: The conclusion link was not itself withdrawn.',
      'NAMED BY: "Christ had a biological father" ([CR1]).',
      'RULE: Commitment 15 -- "I will keep the keystone grade consistent."',
      'APPLIED: The rule requires consistency between the count and keystone; premise 6 is not counted and D6 vs C1 is underdetermined, so D6 stands under the specified keystone definition.',
    ].join('\n'),
  };
  const cgRulRaw = JSON.stringify(cgRulObj, null, 2);
  const cgG2Its = [{
    sid: 'G2', rule: 'E-GATE', ans: 'CHANGE',
    line: 'D6 vs C1 (Matthew 1:18): UNDERDETERMINED -- test -- POINT: P6',
    to: 'D6 vs C1 (Matthew 1:18): CHALLENGER LINK BROKEN -- household distinction unanswered -- POINT: P6',
  }];
  const baseRulApp = baseGateBns.sbApply2024('chatgpt', cgRulRaw, cgF0PostCc, cgG2Its, {});
  const candRulApp = candGateBns.sbApply2024('chatgpt', cgRulRaw, cgF0PostCc, cgG2Its, {});
  check('R50-5d-pkgrcd-applied-pair-sync',
    /D6 vs C1 is underdetermined/.test(baseRulApp.text) &&
    !/D6 vs C1 is underdetermined/.test(candRulApp.text) &&
    /D6 vs C1 is CHALLENGER LINK BROKEN \(updated after G2; pkgRCD\)/.test(candRulApp.text),
    'pkgRCD 6.4e-7 updated stale "D6 vs C1 is underdetermined" inside untouched RULING -- D6 -- STANDS APPLIED:');

  // R50-5e: L2C plain-ASCII Greek/Hebrew transliteration (chatgpt #71744/#71745)
  const row71744 = RUN45808_ENF.find(r => r.id === 71744);
  const s3To = row71744.response_line.replace(/^SENDBACK:\s*S3\s*\|\|\s*CHANGE TO:\s*/i, '').split(' || ')[0].trim();
  const mockOw = [{ book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', transliteration: 'sunerchomai' }];
  const mockLex = [{ strongs_number: 'G4905', original_script: '\u03c3\u03c5\u03bd\u03ad\u03c1\u03c7\u03bf\u03bc\u03b1\u03b9', transliteration: 'synerchomai', anchor_gloss: 'to convene' }];
  const mockKjv = [{ book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' }];
  const baseL2Tg = baseKlb.L2C.tags([['JUDGE', 'J', s3To]]);
  const candL2Tg = candKlb.L2C.tags([['JUDGE', 'J', s3To]]);
  const candL2Chk = candKlb.L2C.check(candL2Tg, mockOw, mockLex);
  const baseLayCure = baseKlb.LAY.cure({ lay: { kind: 'ADVERSE-PREM' }, line: row71744.flagged_line }, { ans: 'CHANGE', to: s3To, why: '' }, { ow: mockOw, lex: mockLex, rows: mockKjv }, {});
  const candLayCure = candKlb.LAY.cure({ lay: { kind: 'ADVERSE-PREM' }, line: row71744.flagged_line }, { ans: 'CHANGE', to: s3To, why: '' }, { ow: mockOw, lex: mockLex, rows: mockKjv }, {});
  const negBogusL2 = candKlb.L2C.check(candKlb.L2C.tags([['JUDGE', 'J', '[L1] Matthew 1:18 "before they came together" [L2] the Greek word xyzzy means "foo"']]), mockOw, mockLex);
  const negNoWordL2 = candKlb.L2C.tags([['JUDGE', 'J', '[L1] Matthew 1:18 "before they came together" [L2] the verse says she was found']]);
  // Blocking Defect #1 adversarial regressions: quoted fallback MUST run first, and "Hebrew wording"/"Greek text"/"Greek passage"/"Greek grammar" MUST yield 0 words!
  const advQuotedText = candKlb.L2C.tags([['JUDGE', 'J', '[L2] The Greek text uses "synerchomai" for coming together']]);
  const advQuotedHeb = candKlb.L2C.tags([['JUDGE', 'J', '[L2] The Hebrew scripture uses "almah" here']]);
  const advNoNounFalse = candKlb.L2C.tags([['JUDGE', 'J', '[L2] Hebrew wording and Greek house and Greek passage and Greek grammar and Greek syntax and Greek translation']]);
  check('R50-5e-l2c-ascii-translit',
    baseL2Tg[0].words.length === 0 && baseLayCure.status === 'UNCURED' &&
    candL2Tg[0].words.some(w => w.w === 'synerchomai') &&
    candL2Chk[0].status === 'COUNTED' &&
    candLayCure.status === 'CURED' &&
    negBogusL2[0].status === 'NOT COUNTED' &&
    negNoWordL2[0].words.length === 0 &&
    advQuotedText[0].words.length === 1 && advQuotedText[0].words[0].w === 'synerchomai' &&
    advQuotedHeb[0].words.length === 1 && advQuotedHeb[0].words[0].w === 'almah' &&
    advNoNounFalse[0].words.length === 0,
    `chatgpt #71744 synerchomai: base=${baseL2Tg[0].words.length} (${baseLayCure.status}) -> cand=${candL2Chk[0].status} (${candLayCure.status}); quoted-first synerchomai/almah preserved; wording/house/passage/grammar=0`);

  // Sweep REAL Run 45763 judgments (incl. Judge 1348) for zero L2C.tagWords false-positive regression!
  const r45763Judg = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45763_judgments.json'), 'utf8'));
  let l2c45763Diffs = 0;
  for (const j of r45763Judg) {
    const rsn = extractReasoning(j.verdict_raw);
    const bt = baseKlb.L2C.tags([['JUDGE', 'J', rsn]]);
    const ct = candKlb.L2C.tags([['JUDGE', 'J', rsn]]);
    if (bt.length !== ct.length) { l2c45763Diffs++; continue; }
    for (let i = 0; i < bt.length; i++) {
      const bw = JSON.stringify(bt[i].words.map(x => x.w));
      const cw = JSON.stringify(ct[i].words.map(x => x.w));
      if (bw !== cw) l2c45763Diffs++;
    }
  }
  check('R50-5f-45763-judg-l2c-zero-reg', l2c45763Diffs === 0,
    `Run 45763 all seated judgments (incl. 1348) L2C.tagWords zero-regression: diffs=${l2c45763Diffs}`);

  // =========================================================================
  // SECTION 6: RUN 45763 ZERO-REGRESSION VERIFICATION
  // =========================================================================
  console.log('\n=== SECTION 6: RUN 45763 ZERO-REGRESSION VERIFICATION ===');

  const cr3_45763 = RUN45763_RES.engine_r3;
  const dr3_45763 = RUN45763_RES.challenger_r3;
  const r45763Cr3Base = [1, 2, 3, 4, 5, 6].map(j => baseKlb.lbFoot(baseKlb.lbBlockText(cr3_45763, j), false).length >= 2);
  const r45763Cr3Cand = [1, 2, 3, 4, 5, 6].map(j => candKlb.lbFoot(candKlb.lbBlockText(cr3_45763, j), false).length >= 2);
  const r45763Dr3Base = [1, 2, 3, 4, 5, 6].map(j => baseKlb.lbFoot(baseKlb.lbBlockText(dr3_45763, j), false).length >= 2);
  const r45763Dr3Cand = [1, 2, 3, 4, 5, 6].map(j => candKlb.lbFoot(candKlb.lbBlockText(dr3_45763, j), false).length >= 2);
  check('R50-6a-45763-lbFoot',
    r45763Cr3Cand.every((v, i) => !r45763Cr3Base[i] || v) &&
    r45763Dr3Cand.every((v, i) => !r45763Dr3Base[i] || v),
    `Run 45763 lbFoot zero-regression: CR3 base=${r45763Cr3Base.filter(Boolean).length}/6 cand=${r45763Cr3Cand.filter(Boolean).length}/6; DR3 base=${r45763Dr3Base.filter(Boolean).length}/6 cand=${r45763Dr3Cand.filter(Boolean).length}/6`);

  // Verify REV49-3 L2C still binds 0 unbound in Run 45763 CR4 and Run 45808 CR4
  const cr4_45763_tags = candKlb.L2C.tags([['DEFENDER', 'CR4', RUN45763_RES.defender_r4]]);
  const cr4_45808_tags = candKlb.L2C.tags([['DEFENDER', 'CR4', RUN45808_RES.defender_r4]]);
  check('R50-6b-l2c-cr4-zero-reg',
    cr4_45763_tags.filter(t => t.verses.length === 0).length === 0 &&
    cr4_45808_tags.filter(t => t.verses.length === 0).length === 0,
    `L2C CR4 unbound tags: Run 45763=0/${cr4_45763_tags.length}, Run 45808=0/${cr4_45808_tags.length}`);

  // Verify REV49-1 K-C row 70474 still CURED
  const row70474 = RUN45763_ENF.find(r => r.id === 70474);
  const srcCure = rebuildMapEntry(candParts, 'Panel Cure Normalize 1');
  const cutCure = srcCure.indexOf('return $input.all()');
  const candCureFns = evalSlice(srcCure.slice(0, cutCure) + 'return { cureVerdicts };\n' + srcCure.slice(cutCure), 'null', {
    $: makeDollar({ 'Send Back Record': {}, 'Gate Build': [{ gate_skip: true }] }),
  });
  const kc70474Res = candCureFns.cureVerdicts([{ rule: 'K-C', link: row70474.item, line: row70474.flagged_line, side: 'DEFENDER' }], { ok: true, text: row70474.full_reply }, {}, { seat: 'qwen4max' })[0];
  check('R50-6c-45763-kc-70474',
    kc70474Res.status === 'CURED',
    `Run 45763 K-C #70474 zero-regression: status=${kc70474Res.status}`);

  console.log('\n====================================================================');
  console.log(`REV50 VERIFICATION SUMMARY: ${PASS} PASS, ${FAIL} FAIL`);
  console.log('====================================================================');
  if (FAIL > 0) {
    console.error('FAILURES:\n' + FAILURES.join('\n'));
    process.exit(1);
  }
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
