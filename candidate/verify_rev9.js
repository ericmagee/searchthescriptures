#!/usr/bin/env node
'use strict';
// verify_rev9.js — Comprehensive Verification & 5-Run Offline Replay Suite
// for Revision 9 (REV9-43362-OPUS).
// Covers Sections A (structural/unpack/pointers/hygiene/revert), B (pos/neg/adversarial
// controls for all 7 items 9.1..9.5), and C (5-run replay across 43236, 43279, 43296, 43310, 43362).
// ZERO live workflow edits, ZERO database writes.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev8_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev9_candidate.json');
const CAND_CHILD = path.join(__dirname, 'wf_child_rev9_candidate.json');
const PATCH_FILE = path.join(__dirname, 'patch_rev9.json');
const REVERT_FILE = path.join(__dirname, 'revert_rev9.json');

const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const md5 = b => crypto.createHash('md5').update(b).digest('hex');

let passed = 0, failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log('[PASS] ' + name);
    passed++;
  } catch (e) {
    console.error('[FAIL] ' + name + ': ' + (e && e.stack || e));
    failed++;
  }
}

const rawBaseMain = fs.readFileSync(BASE_MAIN, 'utf8');
const rawBaseChild = fs.readFileSync(BASE_CHILD, 'utf8');
const rawCandMain = fs.readFileSync(CAND_MAIN, 'utf8');
const rawCandChild = fs.readFileSync(CAND_CHILD, 'utf8');
const rawPatch = fs.readFileSync(PATCH_FILE, 'utf8');
const rawRevert = fs.readFileSync(REVERT_FILE, 'utf8');

const wf8 = JSON.parse(rawBaseMain);
const wf9 = JSON.parse(rawCandMain);
const ch7 = JSON.parse(rawBaseChild);
const ch9 = JSON.parse(rawCandChild);
const rev9 = JSON.parse(rawRevert);

const P8 = C.splitLib(wf8.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const P9 = C.splitLib(wf9.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

// ============================================================================
// SECTION A: Structural Integrity, Unpack/Repack, Manual Pointers, Hygiene, Revert
// ============================================================================
console.log('=== SECTION A: Structural, Unpack/Repack, Pointers, Hygiene & Revert ===');

check('A1. unpack_lib.js V1..V5 on Main Rev 9 & Child Rev 9 (0 failures)', () => {
  const outMainDir = path.join(__dirname, 'unpacked_wf_main_rev9_candidate');
  const outChildDir = path.join(__dirname, 'unpacked_wf_child_rev9_candidate');
  const uMain = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools', 'unpack_lib.js'), CAND_MAIN, outMainDir], { encoding: 'utf8' }));
  assert.deepStrictEqual(uMain.failures, [], 'Main unpack failures: ' + JSON.stringify(uMain.failures));
  assert.strictEqual(uMain.checks.V1_roundtrip_bytes_identical, true);
  assert.strictEqual(uMain.checks.V1b_idx_matches_exact_offsets, true);
  assert.strictEqual(uMain.checks.V2_header_sha_matches, true);
  assert.strictEqual(uMain.checks.V2b_header_linecount_matches, true);
  assert.strictEqual(uMain.checks.V3_all_map_entries_rebuild_to_n, true);
  assert.strictEqual(uMain.checks.V4a_all_map_sources_compile, true);
  assert.strictEqual(uMain.checks.V4b_all_code_nodes_compile, true);
  assert.strictEqual(uMain.checks.V5_all_stubs_rebuild, true);
  assert.strictEqual(uMain.lib_lines, 3946);
  assert.strictEqual(uMain.map_entries, 82);

  const uChild = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools', 'unpack_lib.js'), CAND_CHILD, outChildDir, '--lib', CAND_MAIN], { encoding: 'utf8' }));
  assert.deepStrictEqual(uChild.failures, [], 'Child unpack failures: ' + JSON.stringify(uChild.failures));
  assert.strictEqual(uChild.checks.V4b_all_code_nodes_compile, true);
  assert.strictEqual(uChild.checks.V5_all_stubs_rebuild, true);
  assert.strictEqual(uChild.stub_nodes, 16);
  console.log(`       Main: lines=${uMain.lib_lines} map=${uMain.map_entries} libSha16=${uMain.lib_sha16} mapSha16_engine=${uMain.map_sha16_engine}`);
  console.log(`       Child: stubs=${uChild.stub_nodes} libSha16_inherited=${uMain.lib_sha16}`);
});

check('A2. tools/verify_manual_pointers.py exits 0 with 0 findings', () => {
  const out = execFileSync('python', [
    path.join(ROOT, 'tools', 'verify_manual_pointers.py'),
    '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
    '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
    '--main-wf', CAND_MAIN,
  ], { cwd: ROOT, encoding: 'utf8' });
  console.log('       ' + out.trim().replace(/\n/g, ' | '));
});

check('A3. Hygiene: zero raw UTF-8 em dashes (\\u2014) and zero CR (\\r) in Rev 9 artifacts', () => {
  for (const [label, txt] of [
    ['wf_main_rev9_candidate.json', rawCandMain],
    ['wf_child_rev9_candidate.json', rawCandChild],
    ['patch_rev9.json', rawPatch],
    ['revert_rev9.json', rawRevert],
  ]) {
    assert.strictEqual(txt.includes('\r'), false, label + ' contains CR');
    assert.strictEqual(txt.includes('\u2014'), false, label + ' contains raw UTF-8 em dash');
  }
});

check('A4. Standalone repack_lib.js + diff_package.js match build_rev9.js outputs', () => {
  const tmpMain = path.join(ROOT, 'scratch_tmp', 'rev9_standalone_main.json');
  const tmpChild = path.join(ROOT, 'scratch_tmp', 'rev9_standalone_child.json');
  const rep = JSON.parse(execFileSync('node', [
    path.join(ROOT, 'tools', 'repack_lib.js'),
    '--base', BASE_MAIN,
    '--patch', PATCH_FILE,
    '--out', tmpMain,
    '--child', BASE_CHILD,
    '--child-out', tmpChild,
  ], { encoding: 'utf8' }));
  assert.strictEqual(rep.ok, true);
  assert.strictEqual(rep.verify_rest_of_json_identical, true);
  assert.strictEqual(rep.verify_no_new_computed_dollar, true);
  const fullRep = JSON.parse(fs.readFileSync(tmpMain.replace(/\.json$/, '.report.json'), 'utf8'));
  assert.strictEqual(fullRep.child_changed, false);
  assert.strictEqual(fullRep.verify_child_rest_of_json_identical, true);
  assert.strictEqual(fullRep.map_moved.length, 2);
  const sMain = JSON.parse(fs.readFileSync(tmpMain, 'utf8'));
  assert.strictEqual(sMain.nodes.length, wf9.nodes.length);
  for (let i = 0; i < wf9.nodes.length; i++) {
    assert.strictEqual(JSON.stringify(sMain.nodes[i]), JSON.stringify(wf9.nodes[i]), 'Mismatch at node ' + i + ' (' + wf9.nodes[i].name + ')');
  }
  const diffMd = path.join(ROOT, 'scratch_tmp', 'DIFF_rev9.md');
  execFileSync('node', [
    path.join(ROOT, 'tools', 'diff_package.js'),
    '--patch', PATCH_FILE,
    '--report', tmpMain.replace(/\.json$/, '.report.json'),
    '--revert', REVERT_FILE,
    '--out', diffMd,
    '--title', 'REV9-43362-OPUS Diff',
  ], { encoding: 'utf8' });
  assert.strictEqual(fs.existsSync(diffMd), true);
});

check('A5. Exact node diff scope (4 Main nodes only, identical connections, 0 E-CLOSECON edits) & 100% Rev 8 revert proof', () => {
  assert.strictEqual(wf9.nodes.length, 431);
  assert.strictEqual(wf8.nodes.length, 431);
  assert.strictEqual(JSON.stringify(wf9.connections), JSON.stringify(wf8.connections), 'Connections changed!');
  assert.strictEqual(rawCandChild, rawBaseChild, 'Child should be byte-identical to Rev 7 readback');

  const changed = [];
  for (let i = 0; i < wf8.nodes.length; i++) {
    if (JSON.stringify(wf8.nodes[i]) !== JSON.stringify(wf9.nodes[i])) changed.push(wf8.nodes[i].name);
  }
  assert.deepStrictEqual(changed.slice().sort(), ['Accept Build', 'Init Seats', 'Resolve Seats', 'Shared Library']);

  // Verify E-CLOSECON / ASK 586 J1 lines untouched between Rev 8 & Rev 9
  for (let i = 0; i < P8.lines.length; i++) {
    if (/cecBroken2024|ks586|rd386/.test(P8.lines[i])) {
      assert.strictEqual(P9.lines[i], P8.lines[i], 'E-CLOSECON/ASK 586 J1 line modified at LIB[' + i + ']');
    }
  }

  // Exact Revert proof
  assert.strictEqual(rev9.main.nodes.length, 4);
  assert.strictEqual(rev9.child.nodes.length, 0);
  const restored = JSON.parse(rawCandMain);
  for (const r of rev9.main.nodes) {
    const n = restored.nodes.find(x => x.name === r.node);
    assert.ok(n, 'Missing node ' + r.node);
    assert.strictEqual(sha256(Buffer.from(n.parameters.jsCode, 'utf8')), r.cand_sha256);
    n.parameters.jsCode = r.base_jsCode;
    const orig = wf8.nodes.find(x => x.name === r.node);
    assert.strictEqual(n.parameters.jsCode, orig.parameters.jsCode);
  }
  assert.strictEqual(JSON.stringify(restored), JSON.stringify(wf8), 'Restored workflow JSON object differs from Rev 8');
  console.log('       File hashes (MD5 / SHA-256):');
  for (const f of [PATCH_FILE, CAND_MAIN, CAND_CHILD, REVERT_FILE]) {
    const b = fs.readFileSync(f);
    console.log(`       - ${path.basename(f)}: bytes=${b.length} md5=${md5(b)} sha256=${sha256(b)}`);
  }
});

// ============================================================================
// Helper Compiler for Gate / SendBack / Cure / CLR / Alternate Merge
// ============================================================================
function compileEngineMod(parts, acxMode) {
  const mkCtx = (extraDollar) => {
    const c = {
      $: (name) => {
        if (extraDollar && extraDollar[name]) return extraDollar[name];
        if (acxMode === 'all_footed' && name === 'Assume Check Record') {
          const proxyPress = new Proxy([], {
            get(t, p) {
              if (p === 'filter') return () => [{ side: 'DEFENDER', read: 'FOOTED', quote: 'mock' }];
              return Reflect.get(t, p);
            }
          });
          return { isExecuted: true, first: () => ({ json: { acx: { presses: proxyPress } } }) };
        }
        return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
      },
      console, Math, Date, RegExp, Object, Array, String, Number, Boolean, Set, Map, JSON, Error,
    };
    vm.createContext(c);
    return c;
  };

  const gbLS = C.rebuild(parts.lines, parts.map['Gate Build']).split('\n');
  const gbAt = gbLS.findIndex(l => l.startsWith('const PASS=$('));
  const gbPatched = gbLS.slice(0, gbAt).join('\n') + '\nreturn {gateAnsGround2024,unxSegs,kunxLines,ciRounds};\n' + gbLS.slice(gbAt).join('\n');
  const gFn = vm.runInContext('(function(){\n' + gbPatched + '\n})()', mkCtx());

  const grLS = C.rebuild(parts.lines, parts.map['Gate Record']).split('\n');
  const grAt = grLS.findIndex((l, i) => i > 1200 && /^(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*\$\(/.test(l));
  const grPatched = grLS.slice(0, grAt).join('\n') + '\nreturn {sbApply2024,psGrades,rcLines};\n' + grLS.slice(grAt).join('\n');
  const cFn = vm.runInContext('(function(){\n' + grPatched + '\n})()', mkCtx());

  const pccLS = C.rebuild(parts.lines, parts.map['Panel Cure Check']).split('\n');
  const pccAt = pccLS.findIndex(l => l.startsWith('const PP=$('));
  const pccPatched = pccLS.slice(0, pccAt).join('\n') + '\nreturn {cureRewrite};\n' + pccLS.slice(pccAt).join('\n');
  const pFn = vm.runInContext('(function(){\n' + pccPatched + '\n})()', mkCtx());

  const clrSrc = '(function(){\n' + parts.lines.slice(2003, 2027).join('\n') + '\n' + parts.lines[69] + '\n' + parts.lines.slice(2027, 2031).join('\n') + '\nreturn CLR;\n})()';
  const CLR = vm.runInContext(clrSrc, mkCtx());

  const cspSrc = '(function(){\n' + parts.lines.slice(2003, 2027).join('\n') + '\n' + parts.lines[69] + '\n' + parts.lines.slice(2027, 2031).join('\n') + '\n' + parts.lines.slice(2436, 2444).join('\n') + '\nreturn __CSP;\n})()';
  const CSP = vm.runInContext(cspSrc, mkCtx());

  return { ...gFn, ...cFn, ...pFn, CLR, CSP };
}

const M8 = compileEngineMod(P8, 'all_footed');
const M9 = compileEngineMod(P9, 'all_footed');

function readReason(p) {
  const raw = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  const ei = raw.indexOf('\n}\n');
  try {
    const obj = JSON.parse(ei >= 0 ? raw.slice(0, ei + 2) : raw);
    if (obj && obj.reasoning) return obj.reasoning;
  } catch (e) {}
  return raw;
}

// ============================================================================
// SECTION B: Positive, Negative & Adversarial Controls for ALL 7 Changes
// ============================================================================
console.log('\n=== SECTION B: Positive, Negative & Adversarial Unit + Live Controls ===');

check('B9.1. gateAnsGround2024 (LIB[1667]) strips -- MEETS/-- ANSWER & not on using/treating while preserving true positives', () => {
  // 1. Live 43362 sol (58338 G2) false positive eliminated
  const solTxt = readReason(path.join(ROOT, 'inputs/audit_43362/judge_removed_0_sol.md'));
  const s8 = M8.gateAnsGround2024(solTxt);
  const s9 = M9.gateAnsGround2024(solTxt);
  assert.strictEqual(s8.some(x => x.key === 'ANSWER GROUND|ROMANS 1:3|DR3|D6 VS C1'), true, 'Rev 8 should hit 58338');
  assert.strictEqual(s9.length, 0, 'Rev 9 must return [] on 43362 sol');

  // 2. Live 43279 qwen4max false positive eliminated
  const q279Txt = readReason(path.join(ROOT, 'inputs/audit_43279/judge_1287_qwen4max.md'));
  assert.strictEqual(M8.gateAnsGround2024(q279Txt).some(x => x.key === 'ANSWER GROUND|MATTHEW 1:24|DR3|D1 VS C1'), true);
  assert.strictEqual(M9.gateAnsGround2024(q279Txt).length, 0);

  // 3. Adversarial -- ANSWER [DR3]: "..." & "not on using/treating" disclaimers stripped (DR3 -> DEFENDER side -> checks DEFENDER LINK BROKEN)
  const advTxt = [
    'ANSWER CHECK: Matthew 1:25 -- [DR3] -- MEANS: "knew not till birth" -- ANSWER: "took wife" -- MISSES',
    'COLLISION POINTS',
    'D6 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN (Commitment 3) -- [L1] Matthew 1:18 "found with child" -- MEETS: [CR3] "after Matthew 1:25 taking" -- WHY IT FAILS: not on treating Matthew 1:25 as the start; not using Matthew 1:25 here -- GROUND: [L1] Matthew 1:18 "of the Holy Ghost".',
    'D5 vs C4 (Luke 1:35): DEFENDER LINK BROKEN (Commitment 3) -- [L1] Luke 1:35 -- ANSWER [CR3]: "Matthew 1:25 bounds" -- WHY IT FAILS: not on using Matthew 1:25 or treating Matthew 1:25; [L1] Luke 1:35.',
  ].join('\n');
  assert.strictEqual(M8.gateAnsGround2024(advTxt).length, 2);
  assert.strictEqual(M9.gateAnsGround2024(advTxt).length, 0);

  // 4. Positive control: 43310 sol62 D6 vs C6 where Romans 1:3 is genuinely in GROUND
  const s310Txt = readReason(path.join(ROOT, 'inputs/audit_43310/judge_1295_sol62.md'));
  assert.strictEqual(M9.gateAnsGround2024(s310Txt).some(x => x.key === 'ANSWER GROUND|ROMANS 1:3|DR3|D6 VS C6'), true);

  // 5. Positive control: genuine FOOTED footing reference without disclaimer still fires
  const posTxt = [
    'ANSWER CHECK: Matthew 1:25 -- [DR3] -- MEANS: "knew not till birth" -- ANSWER: "took wife" -- MISSES',
    'COLLISION POINTS',
    'D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 3) -- fails -- GROUND: [L1] Matthew 1:25 "And knew her not".',
  ].join('\n');
  assert.strictEqual(M9.gateAnsGround2024(posTxt).some(x => x.key === 'ANSWER GROUND|MATTHEW 1:25|DR3|D6 VS C3'), true);
});

check('B9.2a+b. Alternate Merge 1 & R2 Alternate Merge MAP scope (3563 inside __CSPOUT after [2450,2455]) & LIB[2471] Gate RECORD-ONLY parity', async () => {
  // Check exact MAP structure in Rev 9
  for (const k of ['Alternate Merge 1', 'R2 Alternate Merge']) {
    const p = P9.map[k].p;
    assert.notStrictEqual(p[0], 3563, k + ' still has 3563 at p[0]');
    const i2450 = p.findIndex(x => Array.isArray(x) && x[0] === 2450 && x[1] === 2455);
    assert.ok(i2450 > 0 && p[i2450 + 1] === 3563, k + ' does not place 3563 immediately after [2450,2455]');
  }

  // Helper to run rebuilt Alternate Merge 1 / R2 Alternate Merge in full VM
  async function runAltMerge(parts, isR2, scenario) {
    const mapKey = isR2 ? 'R2 Alternate Merge' : 'Alternate Merge 1';
    const pfx = isR2 ? 'R2 ' : '';
    const code = C.rebuild(parts.lines, parts.map[mapKey]);
    const bodyBase = {
      payload: {
        judge_seat: 'chatgpt',
        verdict_tag: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        verdict_raw: [
          'RESULT: UNDERDETERMINED',
          'CLAUSE: BROKEN-1 -- n=6 w=0 k=0',
          'KEYSTONE: D6 -- STANDS',
          'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
          'CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
          'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
          'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
          'D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 7) -- old -- GROUND: [L1] Matthew 1:25 "And knew her not"',
        ].join('\n'),
      },
    };
    const acxObj = {
      m524: true,
      facts: [{ side: 'CHALLENGER', n: 6, k: 1, fact: 'Mary is of Davidic descent', both_not_stated: true, r2: false }],
    };
    const sbItems = scenario === 'eassume_ok' ? [
      {
        seat: 'chatgpt',
        sid: 'S7',
        ans: 'CHANGE',
        rule: 'E-ASSUME',
        line: 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
        to: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (assumed fact); premises 1-5 spared.',
        acx: { side: 'CHALLENGER', n: 6, k: 1, fact: 'Mary is of Davidic descent', r2: false },
      },
    ] : scenario === 'eassume_bad_multi' ? [
      {
        seat: 'chatgpt',
        sid: 'S7',
        ans: 'CHANGE',
        rule: 'E-ASSUME',
        line: 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
        to: 'CHALLENGER CONCEDED LINKS: 2 -- Premise 1: UNEXHIBITED; Premise 6: UNEXHIBITED.',
        acx: { side: 'CHALLENGER', n: 6, k: 1, fact: 'Mary is of Davidic descent', r2: false },
      },
    ] : [
      {
        seat: 'chatgpt',
        sid: 'S9',
        ans: 'CHANGE',
        line: 'D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 7) -- old -- GROUND: [L1] Matthew 1:25 "And knew her not"',
        to: 'NOT APPLIED TEST LINE', // will be rejected -> goes to items! Wait: let's inject a change that fails sbApply cleanly:
      },
      {
        seat: 'chatgpt',
        sid: 'S10',
        ans: 'CHANGE',
        line: 'D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 7) -- old -- GROUND: [L1] Matthew 1:25 "And knew her not"',
        to: 'BAD LINE 2',
      },
    ];
    // For gate_parity scenario, use an E-ASSUME regrade-2 refusal or wrong-pair refusal so S9 and S10 stay NOT APPLIED in sbApply2024
    if (scenario === 'gate_parity') {
      sbItems[0] = {
        seat: 'chatgpt',
        sid: 'S9',
        ans: 'CHANGE',
        line: 'D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 7) -- old -- GROUND: [L1] Matthew 1:25 "And knew her not"',
        to: 'D5 vs C4 (Matthew 1:20): UNDERDETERMINED', // pair mismatch -> NOT APPLIED item S9
      };
      sbItems[1] = {
        seat: 'chatgpt',
        sid: 'S10',
        ans: 'CHANGE',
        line: 'D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN (Commitment 7) -- old -- GROUND: [L1] Matthew 1:25 "And knew her not"',
        to: 'D4 vs C3 (Matthew 1:18): UNDERDETERMINED', // pair mismatch -> NOT APPLIED item S10
      };
    }

    const nodeData = {
      [pfx + 'Alternate Merge Seat']: { json: { run_token: 'T-REV9', bodies: [JSON.stringify(bodyBase)], summary: [{ seat: 'chatgpt' }], alternates_seated: ['chatgpt'], drv_removed: [], alternates_tried: [], enforcer_log: [] } },
      [pfx + 'Alt Seated']: { json: { run_token: 'T-REV9', bodies: [JSON.stringify(bodyBase)], alt_seats: [{ seat: 'chatgpt', api_model: 'openai/gpt-test', removed_seat: 'sol' }], judges: [] } },
      [pfx + 'Alt Send Back Record']: { json: { sb_items: sbItems, sb_rows: [] } },
      [pfx + 'Alt Gate Record']: {
        json: {
          bodies: [JSON.stringify(bodyBase)],
          sb_items: sbItems,
          gate_rows: scenario === 'gate_parity' ? [
            { seat: 'chatgpt', kind: 'gate', rule: 'E-GATE', item: 'G3 NOT APPLIED (E-APPLY S9)', cure_status: 'CURED', cure_reason: 'KEEP' },
            { seat: 'chatgpt', kind: 'gate', rule: 'E-GATE', item: 'G4 NOT APPLIED (E-APPLY S10)', cure_status: 'UNCURED', cure_reason: 'counted in drv_uncured: refused' },
          ] : [],
        },
      },
      'Assume Check Record': { json: { acx: acxObj } },
      'Gate Record': { json: { bodies: [JSON.stringify(bodyBase)] } },
      'Panel Cure Check': { json: { bodies: [JSON.stringify(bodyBase)] } },
      'Panel Build': { json: { judges: [] } },
    };

    const $ = (name) => ({
      isExecuted: !!nodeData[name],
      first: () => nodeData[name] || { json: {} },
      all: () => nodeData[name] ? [nodeData[name]] : [],
    });
    const wrapped = new Function('$', '$input', 'return (async()=>{\n' + code + '\n})();');
    const out = await wrapped($, { all: () => [], first: () => ({ json: {} }) });
    return out[0].json;
  }

  // Test 9.2a on Rev 8 vs Rev 9 for BOTH Alternate Merge 1 & R2 Alternate Merge
  for (const isR2 of [false, true]) {
    const tag = isR2 ? 'R2 Alternate Merge' : 'Alternate Merge 1';
    const r8 = await runAltMerge(P8, isR2, 'eassume_ok');
    const r9 = await runAltMerge(P9, isR2, 'eassume_ok');
    const apply8 = r8.enforcer_log.find(x => x.rule === 'E-APPLY' && x.item.startsWith('APPLIED'));
    const apply9 = r9.enforcer_log.find(x => x.rule === 'E-APPLY' && x.item.startsWith('APPLIED'));
    assert.strictEqual(apply8.item, 'APPLIED none', tag + ' Rev 8 must fail S7');
    assert.strictEqual(apply9.item, 'APPLIED S7', tag + ' Rev 9 must apply S7');
    const body9 = JSON.parse(r9.bodies[0]).payload;
    assert.strictEqual(body9.challenger_conceded_links, 1, tag + ' Rev 9 must update challenger_conceded_links=1');
    assert.strictEqual(body9.challenge_standing, 'PROP-DEPENDENT', tag + ' Rev 9 must derive PROP-DEPENDENT');

    // Negative control: regrading 2 premises still refused
    const bad9 = await runAltMerge(P9, isR2, 'eassume_bad_multi');
    const applyBad = bad9.enforcer_log.find(x => x.rule === 'E-APPLY' && x.item.startsWith('APPLIED'));
    assert.strictEqual(applyBad.item, 'APPLIED none', tag + ' multi-premise E-ASSUME must still refuse');

    // Test 9.2b gate_parity
    const g8 = await runAltMerge(P8, isR2, 'gate_parity');
    const g9 = await runAltMerge(P9, isR2, 'gate_parity');
    const s9_8 = g8.enforcer_log.find(x => x.rule === 'E-APPLY' && x.item.startsWith('S9 '));
    const s9_9 = g9.enforcer_log.find(x => x.rule === 'E-APPLY' && x.item.startsWith('S9 '));
    const s10_9 = g9.enforcer_log.find(x => x.rule === 'E-APPLY' && x.item.startsWith('S10 '));
    assert.strictEqual(s9_8.cure_status, 'UNCURED', tag + ' Rev 8 logged UNCURED even when Gate CURED');
    assert.strictEqual(s9_9.cure_status, 'RECORD-ONLY', tag + ' Rev 9 must log RECORD-ONLY when Gate CURED');
    assert.ok(s9_9.cure_reason.startsWith('resolved at E-GATE (G3 NOT APPLIED (E-APPLY S9), CURED): '), tag + ' unexpected reason: ' + s9_9.cure_reason);
    assert.strictEqual(s10_9.cure_status, 'UNCURED', tag + ' Rev 9 must keep UNCURED when Gate UNCURED');
    assert.ok(s10_9.cure_reason.startsWith('answered at the gate (Alt Gate Record): '), tag + ' unexpected S10 reason');
  }
});

check('B9.2c. unxSegs (LIB[423,425]) rescues chatgpt 43362 G1 & sol62 spared list without cutting STEP/ASSUMES/ROWS GIVE', () => {
  const cgSec = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (assumed fact); premises 1\u20135 spared -- STEP: "Davidic flesh according to flesh comes through the woman\'s bearing" -- ASSUMES: Mary is of Davidic descent -- ROWS GIVE: Galatians 4:4 "made of a woman, made under the law"; Romans 1:3 "made of the seed of David according to the flesh".';
  const seg8 = M8.unxSegs(cgSec);
  const seg9 = M9.unxSegs(cgSec);
  assert.strictEqual(seg8.length, 2);
  assert.strictEqual(/ASSUMES/.test(seg8[0].seg), false);
  assert.strictEqual(seg9.length, 1);
  assert.deepStrictEqual(Array.from(seg9[0].ns), [6]);
  assert.strictEqual(/STEP:/.test(seg9[0].seg) && /ASSUMES:/.test(seg9[0].seg) && /ROWS GIVE:/.test(seg9[0].seg), true);

  // Full kunxLines check on chatgpt 43362 G1 text with real Run 43362 rounds
  const realR = {
    CR1: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_01_defender_cr1.md'), 'utf8'),
    DR1: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_01_challenger_dr1.md'), 'utf8'),
    CR2: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_02_defender_cr2.md'), 'utf8'),
    DR2: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_02_challenger_dr2.md'), 'utf8'),
    CR3: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_03_defender_cr3.md'), 'utf8'),
    DR3: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_03_challenger_dr3.md'), 'utf8'),
    CR4: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_04_defender_cr4.md'), 'utf8'),
    DR4: fs.readFileSync(path.join(ROOT, 'inputs/audit_43362/round_04_challenger_dr4.md'), 'utf8'),
  };
  const chatgptFull = readReason(path.join(ROOT, 'inputs/audit_43362/judge_1297_chatgpt.md'));
  const k8 = M8.kunxLines(chatgptFull, realR);
  const k9 = M9.kunxLines(chatgptFull, realR);
  assert.strictEqual(k8.items.some(x => x.link === 'CHALLENGER premise 6'), true, 'Rev 8 should false-trigger K-UNX on chatgpt G1');
  assert.strictEqual(k9.items.length, 0, 'Rev 9 must emit 0 K-UNX items on chatgpt G1');
  assert.strictEqual(k9.marks.length, 0, 'Rev 9 must emit 0 K-UNX marks on chatgpt G1');

  // sol62 "Counted: premise 6; spared: premises 1–5." & qwen4max "Spared: Premise 1..."
  const s62Sec = 'Counted: premise 6; spared: premises 1\u20135. Premises 1\u20136 carry verbatim quotes.';
  const u62 = M9.unxSegs(s62Sec);
  const p6seg = u62.find(x => x.ns.includes(6) && !x.seg.includes('verbatim'));
  assert.ok(p6seg, 'Must find premise 6 segment before spared:');
  assert.strictEqual(p6seg.seg.includes('spared:'), false);
  const s62Full = readReason(path.join(ROOT, 'inputs/audit_43362/judge_1298_sol62.md'));
  const k62_9 = M9.kunxLines(s62Full, realR);
  assert.strictEqual(k62_9.items.some(x => /premise [1-5]\b/.test(x.link)), false, 'sol62 spared premises 1-5 must not trigger K-UNX');

  const qSec = 'Premise 6: UNEXHIBITED (Commitment 5) [L1] Matthew 1:25 "knew her not" Spared: Premise 1 (D1) UNEXHIBITED? NO.';
  const uq = M9.unxSegs(qSec);
  assert.strictEqual(uq[0].ns[0], 6);
  assert.strictEqual(uq[0].seg.includes('Spared:'), false);

  // Negative control: genuinely defective UNEXHIBITED claim naming an already-exhibited [L1] still triggers K-UNX
  const badSec = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (Commitment 8) -- lacks [L1] because Luke 1:27 names Joseph.';
  const kBad = M9.kunxLines(badSec, realR);
  assert.strictEqual(kBad.items.length, 1, 'Negative control must still raise K-UNX');
});

check('B9.3. 6.4e (LIB[1477]) fixes doubled (Commitment 5), optional (verse) in 6.4e-1, RULING KEYSTONE/Premise sync, & negative controls', () => {
  const mkPanelJson = (r, cl, ccl, cpD, cpC) => JSON.stringify({
    verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT',
    conceded_links: cl, challenger_conceded_links: ccl,
    counted_premises_defender: cpD, counted_premises_challenger: cpC, reasoning: r,
  }, null, 2);

  // 1. qwen4max 43362: S16 (CONCEDED 3->2 dropping P5) + G4 (D5 vs C4 -> UNDERDETERMINED)
  const qwenRaw = readReason(path.join(ROOT, 'inputs/audit_43362/judge_1296_qwen4max.md'));
  const qOldD5 = 'D5 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN (Commitment 3) -- old reason -- POINT: P5 -- GROUND: [L1] Matthew 1:20';
  const qOldCnt = 'CONCEDED LINKS: 3 -- counted: Premise 4 (LINK 4 = D4): UNEXHIBITED; Premise 5 (LINK 5 = D5): UNEXHIBITED; Premise 6 (LINK 6 = D6): UNEXHIBITED';
  const qPre = qwenRaw.replace(/^D5 vs C4 \(Matthew 1:20\): UNDERDETERMINED[^\n]*/m, qOldD5).replace(/^CONCEDED LINKS: 2[^\n]*/m, qOldCnt);
  const qNewCnt = qwenRaw.split('\n').find(l => l.startsWith('CONCEDED LINKS:'));
  const qNewD5 = qwenRaw.split('\n').find(l => l.startsWith('D5 vs C4 (Matthew 1:20):'));
  const Rq = M9.sbApply2024('qwen4max', qPre, { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 3, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, [
    { sid: 'S16', ans: 'CHANGE', line: qOldCnt, to: qNewCnt },
    { sid: 'G4', ans: 'CHANGE', line: qOldD5, to: qNewD5 },
  ], {});
  const qOut = M9.cureRewrite(mkPanelJson(qPre, 3, 1, [4, 5, 6], [6]), true, Rq, 'qwen4max', { verdict_tag: 'BROKEN' });
  const qRes = JSON.parse(qOut.slice(0, qOut.lastIndexOf('\n}') + 2)).reasoning;
  assert.ok(/RULING -- D5 vs C4 \(Matthew 1:20\) -- UNDERDETERMINED \(derived by the engine/.test(qRes));
  assert.ok(/RULING -- Premise 5 \(LINK 5 = D5\) -- SPARED \(Commitment 5\) \(derived by the engine/.test(qRes));
  assert.strictEqual(qRes.includes('(Commitment 5) (Commitment 5)'), false, 'Doubled Commitment 5 on qwen4max');
  assert.strictEqual(/RULING -- KEYSTONE D6 -- BROKEN/.test(qRes), true, 'Negative control: BROKEN KEYSTONE must stay BROKEN');
  assert.strictEqual(/RULING -- Premise 4 \(LINK 4 = D4\) -- UNEXHIBITED/.test(qRes), true, 'Negative control: still-counted Premise 4 must stay UNEXHIBITED');
  assert.strictEqual(qOut.includes('RULE: K-CNT'), false, 'False K-CNT 58421 must disappear');

  // 2. sol62 43362: S1 + S6 + S12 (direct KEYSTONE) AND derived KEYSTONE (without S12)
  const s62Raw = readReason(path.join(ROOT, 'inputs/audit_43362/judge_1298_sol62.md'));
  const sOldD6 = 'D6 vs C3 (Matthew 1:24\u201325; Isaiah 7:14): DEFENDER LINK BROKEN (Commitment 7) -- old -- POINT: P9 -- GROUND: [L1] Matthew 1:25';
  const sOldKey = 'KEYSTONE: D6 -- BROKEN -- old';
  const sOldIsa = 'ANSWER CHECK: Isaiah 7:14 -- [CR4] -- MEANS: "Isaiah foretells virgin conception fulfilled in Mary." -- ANSWER: "earlier" -- MISSES';
  const sPre = s62Raw
    .replace(/^D6 vs C3[^\n]*/m, sOldD6)
    .replace(/^KEYSTONE: D6 -- STANDS[^\n]*/m, sOldKey)
    .replace(/^CONCEDED LINKS: 0[^\n]*/m, 'CONCEDED LINKS: 1 -- Counted 6; spared 1, 2, 3, 4, 5.')
    .replace(/^Premise 6: SPARED[^\n]*/m, 'Premise 6: UNEXHIBITED (Commitment 5). Isaiah 7:14 left unanswered.')
    .replace(/^ANSWER CHECK: Isaiah 7:14[^\n]*/m, sOldIsa)
    .replace(/^RULING -- defender premise 6 -- SPARED[^\n]*/m, 'RULING -- defender premise 6 -- UNEXHIBITED (Commitment 5)');
  const sNewD6 = s62Raw.split('\n').find(l => l.startsWith('D6 vs C3'));
  const sNewKey = s62Raw.split('\n').find(l => l.startsWith('KEYSTONE:'));
  const sNewIsa = s62Raw.split('\n').find(l => l.startsWith('ANSWER CHECK: Isaiah 7:14'));

  for (const withS12 of [true, false]) {
    const its = [{ sid: 'S1', ans: 'CHANGE', line: sOldIsa, to: sNewIsa }, { sid: 'S6', ans: 'CHANGE', line: sOldD6, to: sNewD6 }];
    if (withS12) its.push({ sid: 'S12', ans: 'CHANGE', line: sOldKey, to: sNewKey });
    const Rs = M9.sbApply2024('sol62', sPre, { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, its, {});
    const sOut = M9.cureRewrite(mkPanelJson(sPre, 1, 1, [6], [6]), true, Rs, 'sol62', { verdict_tag: 'BROKEN' });
    const sRes = JSON.parse(sOut.slice(0, sOut.lastIndexOf('\n}') + 2)).reasoning;
    const p6Line = sRes.split('\n').find(l => /^RULING -- defender premise 6/.test(l));
    assert.strictEqual(p6Line, 'RULING -- defender premise 6 -- SPARED (Commitment 5; moved to MEETS after S1)', 'sol62 non-doubled Commitment 5 failed');
    assert.ok(/^RULING -- P9, D6 and keystone -- STANDS \(derived by the engine from KEYSTONE D6 STANDS/m.test(sRes), 'sol62 P9 keystone sync failed (withS12=' + withS12 + ')');
    const p9Idx = sRes.split('\n').findIndex(l => /^RULING -- P9, D6 and keystone/.test(l));
    assert.ok(sRes.split('\n')[p9Idx + 4].endsWith('; so STANDS (Commitment 7).'), '6.4e-6 APPLIED tail mismatch');
  }
});

check('B9.4. CLR LBL (LIB[2004]) includes RULING\\b so RULING cards never bleed into CONCEDED LINKS', () => {
  const qwenTxt = readReason(path.join(ROOT, 'inputs/audit_43362/judge_1296_qwen4max.md'));
  const r8 = M8.CLR.read(qwenTxt, 'CHALLENGER');
  const r9 = M9.CLR.read(qwenTxt, 'CHALLENGER');
  const csp9 = M9.CSP(qwenTxt, 2, 1);
  assert.strictEqual(r8.counted.length, 2, 'Rev 8 leaked PREMISE4 into CHALLENGER');
  assert.strictEqual(r8.cont, 1);
  assert.strictEqual(r9.counted.length, 1);
  assert.strictEqual(r9.cont, 0);
  assert.strictEqual(csp9.challenger.unexhibited, 1);
  assert.deepStrictEqual(Array.from(csp9.challenger.unexhibited_items), ['premise 6']);

  // Negative control: genuine multi-line CONCEDED LINKS continuation without RULING
  const multi = 'CHALLENGER CONCEDED LINKS: 2\nPremise 2: UNEXHIBITED (Commitment 5).\nPremise 6: UNEXHIBITED (Commitment 8).\nRULING -- Premise 4 -- UNEXHIBITED';
  const rm = M9.CLR.read(multi, 'CHALLENGER');
  assert.strictEqual(rm.counted.length, 2);
  assert.deepStrictEqual(Array.from(rm.counted.map(x => x.num)), [2, 6]);
});

check('B9.5. opus allow-list works cleanly in Init Seats, Resolve Seats & Accept Build (plus luna end-of-order parity & anthropic debater conflict)', () => {
  const runNodeFn = (parts, nodeName, wfObj, inputItems, nodeMap) => {
    const n = wfObj.nodes.find(x => x.name === nodeName);
    const ctx = {
      $: (k) => nodeMap[k] || { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
      $input: { all: () => inputItems, first: () => inputItems[0] },
      $execution: { id: 'exec-rev9-test', customData: { set: () => {} } },
      console, Math, Date, RegExp, Object, Array, String, Number, Boolean, Set, Map, JSON, Error,
    };
    vm.createContext(ctx);
    return vm.runInContext('(function(){\n' + n.parameters.jsCode + '\n})()', ctx);
  };

  // Sample model_config rows including opus & luna
  const baseMc = [
    { seat: 'chatgpt', family: 'openai', api_model: 'openai/gpt-6', max_tokens: 16000 },
    { seat: 'gemini', family: 'google', api_model: 'google/gemini-3', max_tokens: 16000 },
    { seat: 'claude_synthesis', family: 'anthropic', api_model: 'anthropic/claude-sonnet-4', max_tokens: 16000 },
    { seat: 'deepseek_debate', family: 'deepseek', api_model: 'deepseek-reasoner', max_tokens: 16000 },
    { seat: 'qwen4max', family: 'qwen', api_model: 'qwen/qwen4-max', max_tokens: 16000 },
    { seat: 'sol', family: 'openai', api_model: 'openai/gpt-5-sol', max_tokens: 16000 },
    { seat: 'sol62', family: 'openai', api_model: 'openai/gpt-6.2', max_tokens: 16000 },
    { seat: 'glm', family: 'zhipu', api_model: 'zhipu/glm-5', max_tokens: 16000 },
    { seat: 'grok', family: 'xai', api_model: 'x-ai/grok-4', max_tokens: 16000 },
    { seat: 'spark', family: 'meta', api_model: 'meta/llama-4', max_tokens: 16000 },
    { seat: 'opus', family: 'anthropic', api_model: 'anthropic/claude-opus-5-5', max_tokens: 16000 },
    { seat: 'luna', family: 'openai', api_model: 'openai/gpt-5-luna', max_tokens: 16000 },
  ];
  const jo = { version: 99, panel: ['qwen4max', 'glm', 'grok', 'opus'], alternate: ['luna'] };

  // 1. Init Seats: grok + glm + opus when debaters are qwen4max (qwen) vs gemini (google) -> wait: use deepseek vs qwen4max or non-google/xai? Use claude vs spark -> no, claude conflicts anthropic! Use spark (meta) vs deepseek (deepseek) -> panel candidates qwen4max, glm, grok, opus (opus conflicts nobody, luna at end in alternate/single_judge!)
  const makeInitMap = (defEng, chalEng, order) => ({
    'Debate Start': { isExecuted: true, first: () => ({ json: { topic: 'T', defender: { engine: defEng }, challenger: { engine: chalEng } } }) },
    'Dry Run Config': { isExecuted: false, first: () => ({ json: {} }) },
    'Judge Order Read': { isExecuted: true, first: () => ({ json: order }) },
    'Debate Queue Next': { isExecuted: false, first: () => ({ json: {} }) },
    'Fence Override Read': { isExecuted: false, first: () => ({ json: {} }) },
  });

  const makeInitIn = (defEng, chalEng, seatsAsked) => [{
    json: {
      acc: { seats: seatsAsked.map(s => ({ seat: s, placed: true })) },
      src: { topic: 'T', defender: { engine: defEng, profile: 'oracle' }, challenger: { engine: chalEng, profile: 'plain' } },
    },
  }];

  // Alt order check in Init Seats (pfree.slice(3)): Rev 8 JFAM_I drops opus as 'not an OpenRouter seat'; Rev 9 keeps opus alongside luna
  const jo2 = { version: 99, panel: ['qwen4max', 'glm', 'grok'], alternate: ['opus', 'luna'] };
  const i8b = runNodeFn(P8, 'Init Seats', wf8, makeInitIn('spark', 'gemini', jo2.panel.concat(jo2.alternate)), makeInitMap('spark', 'gemini', jo2))[0].json;
  const i9b = runNodeFn(P9, 'Init Seats', wf9, makeInitIn('spark', 'gemini', jo2.panel.concat(jo2.alternate)), makeInitMap('spark', 'gemini', jo2))[0].json;
  assert.strictEqual(i8b.alt_order.includes('opus'), false, 'Rev 8 Init Seats must drop opus from alt_order (not an OpenRouter seat)');
  assert.deepStrictEqual(Array.from(i9b.alt_order), ['opus', 'luna'], 'Rev 9 Init Seats must include opus and keep luna in alt_order');
  assert.strictEqual(i9b.single_judge, 'qwen4max');

  // Panel order when opus is at front of panel:
  const jo1 = { version: 99, panel: ['qwen4max', 'glm', 'opus'], alternate: ['grok', 'luna'] };
  const i9 = runNodeFn(P9, 'Init Seats', wf9, makeInitIn('spark', 'gemini', jo1.panel.concat(jo1.alternate)), makeInitMap('spark', 'gemini', jo1))[0].json;
  assert.strictEqual(i9.panel_order.includes('opus'), true, 'Rev 9 Init Seats includes opus in panel_order');
  assert.strictEqual(i9.alt_order.includes('luna'), true, 'Rev 9 Init Seats keeps luna in alt_order');

  // When claude (anthropic) debates spark (meta): opus must be barred by FAM_PANEL
  const i9c = runNodeFn(P9, 'Init Seats', wf9, makeInitIn('claude', 'spark', jo2.panel.concat(jo2.alternate)), makeInitMap('claude', 'spark', jo2))[0].json;
  assert.strictEqual(i9c.alt_order.includes('opus'), false, 'FAM_PANEL anthropic conflict must bar opus');
  assert.strictEqual(i9c.alt_order.includes('luna'), true, 'luna stays eligible when claude debates spark');

  // 2. Resolve Seats: opus in panel_order & alt_order gets fam='openrouter' (Rev 8 left fam=undefined / dropped from alternates)
  const mcItems = baseMc.map(x => ({ json: x }));
  const resolveMap = {
    'Init Seats': { isExecuted: true, first: () => ({ json: { ...i9b, panel_order: ['qwen4max', 'glm', 'opus'], panel_reserve: 'grok', alt_order: ['opus', 'luna'], single_judge: 'opus' } }) },
    'Fetch Models': { isExecuted: true, all: () => mcItems },
    'Accept Result Read': { isExecuted: true, all: () => [] },
    'Debate State Read': { isExecuted: false, first: () => ({ json: {} }) },
    'Quote Report': { isExecuted: false, first: () => ({ json: {} }) },
  };
  const r8 = runNodeFn(P8, 'Resolve Seats', wf8, mcItems, resolveMap)[0].json;
  const r9 = runNodeFn(P9, 'Resolve Seats', wf9, mcItems, resolveMap)[0].json;
  assert.strictEqual(r8.judges.find(j => j.seat === 'opus').fam, undefined, 'Rev 8 Resolve Seats has undefined fam for opus');
  assert.strictEqual(r8.alternates.some(a => a.seat === 'opus'), false, 'Rev 8 Resolve Seats drops opus from alternates');
  assert.strictEqual(r9.judges.find(j => j.seat === 'opus').fam, 'openrouter', 'Rev 9 Resolve Seats resolves opus fam=openrouter');
  assert.strictEqual(r9.alternates.some(a => a.seat === 'opus' && a.fam === 'openrouter'), true, 'Rev 9 Resolve Seats includes opus in alternates');
  assert.strictEqual(r9.enforcer.seat, 'luna', 'luna stays enforcer when not anthropic/debater');

  // 3. Accept Build: reads POSTURE Accept Build from Shared Library; ENG_SEAT includes opus; builds openrouter accept request for opus & luna
  const abMap = {
    'Shared Library': { params: { jsCode: wf9.nodes.find(x => x.name === 'Shared Library').parameters.jsCode } },
    'Debate Start': { isExecuted: true, first: () => ({ json: { defender: { engine: 'spark' }, challenger: { engine: 'gemini' } } }) },
    'Dry Run Config': { isExecuted: false, first: () => ({ json: {} }) },
    'Judge Order Read': { isExecuted: true, first: () => ({ json: { panel: ['qwen4max', 'glm', 'grok'], alternate: ['opus', 'luna'] } }) },
  };
  const abOut = runNodeFn(P9, 'Accept Build', wf9, mcItems, abMap);
  const accSeats = abOut.map(x => x.json.acc.seat);
  assert.ok(accSeats.includes('opus') && accSeats.includes('luna'), 'Accept Build must ask opus and luna');
  assert.ok(wf9.nodes.find(x => x.name === 'Accept Build').parameters.jsCode.includes("sonnet:'sonnet',opus:'opus'"));
});

// ============================================================================
// SECTION C: Full 5-Run Historical Non-Regression + Run 43362 Rescue Sweep
// ============================================================================
console.log('\n=== SECTION C: 5-Run Historical Non-Regression + 43362 Replay Sweep ===');

check('C1. 5-Run sweep (43236, 43279, 43296, 43310, 43362): zero regressions, exact target fixes only', () => {
  const runs = ['43236', '43279', '43296', '43310', '43362'];
  let filesChecked = 0, agChanges = 0, clrChanges = 0;
  for (const run of runs) {
    const dir = path.join(ROOT, 'inputs', 'audit_' + run);
    for (const f of fs.readdirSync(dir).filter(x => x.startsWith('judge_') && x.endsWith('.md')).sort()) {
      filesChecked++;
      const txt = readReason(path.join(dir, f));
      const id = run + '/' + f;

      // gateAnsGround2024 diff check
      const g8 = M8.gateAnsGround2024(txt).map(x => x.key);
      const g9 = M9.gateAnsGround2024(txt).map(x => x.key);
      if (JSON.stringify(g8) !== JSON.stringify(g9)) {
        agChanges++;
        assert.ok(
          id === '43362/judge_removed_0_sol.md' || id === '43279/judge_1287_qwen4max.md',
          'Unexpected gateAnsGround2024 diff on ' + id + ': ' + JSON.stringify(g8) + ' -> ' + JSON.stringify(g9)
        );
        console.log(`       [9.1 RESCUE] ${id}: ${JSON.stringify(g8)} -> ${JSON.stringify(g9)}`);
      }

      // CLR.read diff check
      for (const sd of ['DEFENDER', 'CHALLENGER']) {
        const c8 = M8.CLR.read(txt, sd);
        const c9 = M9.CLR.read(txt, sd);
        const u8 = c8 ? c8.counted.filter(x => x.tag === 'UNEXHIBITED').length : null;
        const u9 = c9 ? c9.counted.filter(x => x.tag === 'UNEXHIBITED').length : null;
        if (u8 !== u9) {
          clrChanges++;
          assert.strictEqual(id + ':' + sd, '43362/judge_1296_qwen4max.md:CHALLENGER', 'Unexpected CLR diff on ' + id);
          assert.strictEqual(u8, 2);
          assert.strictEqual(u9, 1);
          console.log(`       [9.4 RESCUE] ${id} (${sd}): unexhibited ${u8} -> ${u9}`);
        }
      }
    }
  }
  console.log(`       Swept ${filesChecked} judge verdicts across 5 runs (agDiffs=${agChanges}, clrDiffs=${clrChanges}).`);
});

console.log('\n============================================================');
console.log(`VERIFY REV 9 SUMMARY: passed=${passed} failed=${failed}`);
process.exit(failed ? 1 : 0);
