#!/usr/bin/env node
'use strict';
// verify_rev10.js — Comprehensive Verification & 6-Run Offline Replay Suite
// for Revision 10 (REV10-43379, Shared Library ONLY).
// Covers Sections A (structural/unpack/pointers/hygiene/revert), B (pos/neg/adversarial
// controls for 10.1a, 10.1b, 10.2, 10.3, 10.4), and C (6-run replay across 43236, 43279,
// 43296, 43310, 43362, 43379).
// ZERO live workflow edits, ZERO database writes.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev9_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev10_candidate.json');
const CAND_CHILD = path.join(__dirname, 'wf_child_rev10_candidate.json');
const PATCH_FILE = path.join(__dirname, 'patch_rev10.json');
const REVERT_FILE = path.join(__dirname, 'revert_rev10.json');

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

const wf9 = JSON.parse(rawBaseMain);
const wf10 = JSON.parse(rawCandMain);
const ch7 = JSON.parse(rawBaseChild);
const ch10 = JSON.parse(rawCandChild);
const rev10 = JSON.parse(rawRevert);

const P9 = C.splitLib(wf9.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const P10 = C.splitLib(wf10.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

// ============================================================================
// SECTION A: Structural Integrity, Unpack/Repack, Manual Pointers, Hygiene, Revert
// ============================================================================
console.log('=== SECTION A: Structural, Unpack/Repack, Pointers, Hygiene & Revert ===');

check('A1. unpack_lib.js V1..V5 on Main Rev 10 & Child Rev 10 (0 failures)', () => {
  const outMainDir = path.join(__dirname, 'unpacked_wf_main_rev10_candidate');
  const outChildDir = path.join(__dirname, 'unpacked_wf_child_rev10_candidate');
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

check('A3. Hygiene: zero raw UTF-8 em dashes (\\u2014) and zero CR (\\r) in Rev 10 artifacts', () => {
  for (const [label, txt] of [
    ['wf_main_rev10_candidate.json', rawCandMain],
    ['wf_child_rev10_candidate.json', rawCandChild],
    ['patch_rev10.json', rawPatch],
    ['revert_rev10.json', rawRevert],
  ]) {
    assert.strictEqual(txt.includes('\r'), false, label + ' contains CR');
    assert.strictEqual(txt.includes('\u2014'), false, label + ' contains raw UTF-8 em dash');
  }
});

check('A4. Standalone repack_lib.js + diff_package.js match build_rev10.js outputs', () => {
  const tmpMain = path.join(ROOT, 'scratch_tmp', 'rev10_standalone_main.json');
  const tmpChild = path.join(ROOT, 'scratch_tmp', 'rev10_standalone_child.json');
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
  const sMain = JSON.parse(fs.readFileSync(tmpMain, 'utf8'));
  assert.strictEqual(sMain.nodes.length, wf10.nodes.length);
  for (let i = 0; i < wf10.nodes.length; i++) {
    assert.strictEqual(JSON.stringify(sMain.nodes[i]), JSON.stringify(wf10.nodes[i]), 'Mismatch at node ' + i + ' (' + wf10.nodes[i].name + ')');
  }
  const diffMd = path.join(ROOT, 'scratch_tmp', 'DIFF_rev10.md');
  execFileSync('node', [
    path.join(ROOT, 'tools', 'diff_package.js'),
    '--patch', PATCH_FILE,
    '--report', tmpMain.replace(/\.json$/, '.report.json'),
    '--revert', REVERT_FILE,
    '--out', diffMd,
    '--title', 'REV10-43379 Diff',
  ], { encoding: 'utf8' });
  assert.strictEqual(fs.existsSync(diffMd), true);
});

check('A5. Exact node diff scope (Shared Library ONLY, identical connections) & 100% Rev 9 revert proof', () => {
  assert.strictEqual(wf10.nodes.length, 431);
  assert.strictEqual(wf9.nodes.length, 431);
  assert.strictEqual(JSON.stringify(wf10.connections), JSON.stringify(wf9.connections), 'Connections changed!');
  assert.strictEqual(rawCandChild, rawBaseChild, 'Child must be byte-identical to Rev 7 readback');

  const changed = [];
  for (let i = 0; i < wf9.nodes.length; i++) {
    if (JSON.stringify(wf9.nodes[i]) !== JSON.stringify(wf10.nodes[i])) changed.push(wf9.nodes[i].name);
  }
  assert.deepStrictEqual(changed, ['Shared Library']);

  // Verify ONLY target LIB indices (429, 1448, 1477, 2822, 2824, 2844, 3497) changed in LIB
  const libDiffs = [];
  for (let i = 0; i < P9.lines.length; i++) {
    if (P9.lines[i] !== P10.lines[i]) libDiffs.push(i);
  }
  assert.deepStrictEqual(libDiffs, [429, 1448, 1477, 2822, 2824, 2844, 3497]);

  // Exact Revert proof
  assert.strictEqual(rev10.main.nodes.length, 1);
  assert.strictEqual(rev10.child.nodes.length, 0);
  const restored = JSON.parse(rawCandMain);
  const r = rev10.main.nodes[0];
  const n = restored.nodes.find(x => x.name === r.node);
  assert.ok(n && r.node === 'Shared Library');
  assert.strictEqual(sha256(Buffer.from(n.parameters.jsCode, 'utf8')), r.cand_sha256);
  n.parameters.jsCode = r.base_jsCode;
  assert.strictEqual(JSON.stringify(restored), JSON.stringify(wf9), 'Restored workflow differs from Rev 9');

  console.log('       File hashes (MD5 / SHA-256):');
  for (const f of [PATCH_FILE, CAND_MAIN, CAND_CHILD, REVERT_FILE]) {
    const b = fs.readFileSync(f);
    console.log(`       - ${path.basename(f)}: bytes=${b.length} md5=${md5(b)} sha256=${sha256(b)}`);
  }
});

// ============================================================================
// Engine Module Compilers (Rev 9 vs Rev 10 rebuilt directly from MAP & LIB)
// ============================================================================
function compileEngineMod(parts, citedVerses = []) {
  const mkCtx = (extraDollar) => {
    const c = {
      $: (name) => {
        if (extraDollar && extraDollar[name]) return extraDollar[name];
        if (name === 'Cited Verses') {
          return { isExecuted: true, all: () => citedVerses.map(v => ({ json: v })), first: () => ({ json: citedVerses[0] || {} }) };
        }
        if (name === 'Assume Check Record') {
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
      $input: { first: () => ({ json: {} }), all: () => [] },
      console, Math, Date, RegExp, Object, Array, String, Number, Boolean, Set, Map, JSON, Error,
    };
    vm.createContext(c);
    return c;
  };

  const gbLS = C.rebuild(parts.lines, parts.map['Gate Build']).split('\n');
  const gbAt = gbLS.findIndex(l => l.startsWith('const PASS=$('));
  const gbPatched = gbLS.slice(0, gbAt).join('\n') + '\nreturn {gateAnsGround2024,unxSegs,unxLack,kunxLines,ciRounds};\n' + gbLS.slice(gbAt).join('\n');
  const gFn = vm.runInContext('(function(){\n' + gbPatched + '\n})()', mkCtx());

  const grLS = C.rebuild(parts.lines, parts.map['Gate Record']).split('\n');
  const grAt = grLS.findIndex((l, i) => i > 1200 && /^(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*\$\(/.test(l));
  const grPatched = grLS.slice(0, grAt).join('\n') + '\nreturn {sbApply2024,psGrades,rcLines};\n' + grLS.slice(grAt).join('\n');
  const cFn = vm.runInContext('(function(){\n' + grPatched + '\n})()', mkCtx());

  const pccLS = C.rebuild(parts.lines, parts.map['Panel Cure Check']).split('\n');
  const pccAt = pccLS.findIndex(l => l.startsWith('const PP=$('));
  const pccPatched = pccLS.slice(0, pccAt).join('\n') + '\nreturn {cureRewrite};\n' + pccLS.slice(pccAt).join('\n');
  const pFn = vm.runInContext('(function(){\n' + pccPatched + '\n})()', mkCtx());

  const sbbLS = C.rebuild(parts.lines, parts.map['Send Back Build']).split('\n');
  const sbbAt = sbbLS.findIndex(l => l.startsWith('const PASS=$input'));
  const sbbPatched = sbbLS.slice(0, sbbAt).join('\n') + '\nreturn {LAY,wnOff390};\n' + sbbLS.slice(sbbAt).join('\n');
  const lFn = vm.runInContext('(function(){\n' + sbbPatched + '\n})()', mkCtx());

  const sbRecAlt = (mk) => {
    const ls = C.rebuild(parts.lines, parts.map[mk]).split('\n');
    const at = ls.findIndex((l, i) => i > 1200 && /^(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*\$\(/.test(l));
    const patched = ls.slice(0, at).join('\n') + '\nreturn {sbApply2024};\n' + ls.slice(at).join('\n');
    return vm.runInContext('(function(){\n' + patched + '\n})()', mkCtx()).sbApply2024;
  };
  const sbApplyAlt = sbRecAlt('Alt Gate Record');
  const sbApplyR2 = sbRecAlt('R2 Alt Gate Record');

  const clrSrc = '(function(){\n' + parts.lines.slice(2003, 2027).join('\n') + '\n' + parts.lines[69] + '\n' + parts.lines.slice(2027, 2031).join('\n') + '\nreturn CLR;\n})()';
  const CLR = vm.runInContext(clrSrc, mkCtx());

  return { ...gFn, ...cFn, ...pFn, ...lFn, CLR, sbApplyAlt, sbApplyR2 };
}

const kjvCited43379 = [
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  { book: '2 Samuel', chapter: 7, verse: 12, text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.' },
  { book: 'Genesis', chapter: 3, verse: 15, text: 'And I will put enmity between thee and the woman, and between thy seed and her seed; it shall bruise thy head, and thou shalt bruise his heel.' },
  { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.' },
  { book: 'Genesis', chapter: 4, verse: 25, text: 'And Adam knew his wife again; and she bare a son, and called his name Seth: For God, said she, hath appointed me another seed instead of Abel, whom Cain slew.' },
  { book: 'Galatians', chapter: 4, verse: 4, text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,' },
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
];

const M9 = compileEngineMod(P9, kjvCited43379);
const M10 = compileEngineMod(P10, kjvCited43379);

function readReason(p) {
  const raw = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  const ei = raw.indexOf('\n}\n');
  try {
    const obj = JSON.parse(ei >= 0 ? raw.slice(0, ei + 2) : raw);
    if (obj && obj.reasoning) return obj.reasoning;
  } catch (e) {}
  return raw;
}

function loadRounds(dir) {
  const out = { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' };
  for (const f of fs.readdirSync(dir).sort()) {
    if (/^col_/i.test(f) || !f.endsWith('.md')) continue;
    let m = f.match(/^([cd])([1-4])\.md$/);
    if (m) {
      out[(m[1] === 'd' ? 'CR' : 'DR') + m[2]] = fs.readFileSync(path.join(dir, f), 'utf8');
      continue;
    }
    m = f.match(/^round_0([1-4])_(defender|challenger)/);
    if (m) {
      const txt = fs.readFileSync(path.join(dir, f), 'utf8');
      if (!txt.trim()) continue;
      const side = /^\s*DEFENDER\b/i.test(txt) ? 'CR' : (/^\s*CHALLENGER\b/i.test(txt) ? 'DR' : (m[2] === 'defender' ? 'CR' : 'DR'));
      out[side + m[1]] = txt;
    }
  }
  return out;
}

// Helper to run rebuilt *Send Back Record end-to-end record tail cleanly in VM
function runSendBackRecordTail(parts, mapKey, absmObj, layfObj) {
  const sbRec = C.rebuild(parts.lines, parts.map[mapKey]).split('\n');
  const a = sbRec.findIndex(l => /let bodies=null,anySil=false/.test(l));
  const b = sbRec.findIndex((l, i) => i > a && /^return \[\{json:/.test(l));
  assert.ok(a >= 0 && b > a, 'Could not locate Send Back Record tail in ' + mapKey);
  const tailSlice = sbRec.slice(a, b + 1).join('\n');
  const bodyObj = { payload: { judge_seat: 'sol62', drv_uncured: 0, verdict_raw: 'BASE_VERDICT' } };
  const passObj = { bodies: [JSON.stringify(bodyObj)], alt_needed: false };
  const fallbackNode = mapKey === 'Send Back Record' ? 'Panel Cure Check' : (mapKey === 'Alt Send Back Record' ? 'Alt Seated' : 'R2 Alt Seated');
  const ctx = {
    PASS: passObj,
    B: [], ns: [], tally: {}, errors: [], rows: [], shown: [], __VP3: null,
    KSC: { LIVE: false }, B7: { LIVE: false },
    ECF: {}, UNDF: {}, ABSF: {}, B7M: {}, IMPM: {}, MNPM: {}, PABM: {}, KSCM: {}, ACXM: {}, DLUC: {}, SIL: {},
    ABSM: absmObj, LAYF: layfObj,
    __oaSkip: () => false,
    __seatOf: x => JSON.parse(x).payload.judge_seat,
    __trm: x => x,
    $: (name) => {
      assert.strictEqual(name, fallbackNode, mapKey + ' must preserve fallback node ' + fallbackNode);
      return { first: () => ({ json: { bodies: [JSON.stringify(bodyObj)] } }) };
    },
    Object, Array, String, JSON,
  };
  const out = vm.runInNewContext('(function(){\n' + tailSlice + '\n})()', ctx);
  const p = out[0].json.bodies ? JSON.parse(out[0].json.bodies[0]).payload : bodyObj.payload;
  return { out: out[0].json, payload: p };
}

// ============================================================================
// SECTION B: Positive, Negative & Adversarial Controls for All 5 Fixes
// ============================================================================
console.log('\n=== SECTION B: Unit, Live-Regression & Adversarial Controls ===');

check('B10.1a. *Send Back Record (Panel, Alt, R2 Alt) un-nests LAYF from ABSM & exposes lay_counted', () => {
  const jsEq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m);
  for (const mk of ['Send Back Record', 'Alt Send Back Record', 'R2 Alt Send Back Record']) {
    // Verify MAP fallback node difference preserved
    const r9 = runSendBackRecordTail(P9, mk, {}, { sol62: ['S13 (E-LAY KEYSTONE D6: no [L2])'] });
    assert.strictEqual(r9.payload.drv_uncured, 0, mk + ' Rev 9 silently dropped LAYF when ABSM={}');
    assert.strictEqual(/AUDIT v58/.test(r9.payload.verdict_raw), false);
    assert.strictEqual('lay_counted' in r9.out.sendback, false);

    // 1. Positive: LAYF non-empty, ABSM empty
    const r10LayOnly = runSendBackRecordTail(P10, mk, {}, { sol62: ['S13 (E-LAY KEYSTONE D6: no [L2])'] });
    assert.strictEqual(r10LayOnly.payload.drv_uncured, 1, mk + ' Rev 10 must increment drv_uncured');
    assert.strictEqual(/\[AUDIT v58: LAYERS UNCURED/.test(r10LayOnly.payload.verdict_raw), true, mk + ' Rev 10 must append [AUDIT v58]');
    assert.strictEqual(r10LayOnly.out.alt_needed, true, mk + ' Rev 10 must set alt_needed=true');
    jsEq(r10LayOnly.out.sendback.lay_counted, [{ seat: 'sol62', items: ['S13 (E-LAY KEYSTONE D6: no [L2])'] }]);
    assert.strictEqual(/AUDIT v43/.test(r10LayOnly.payload.verdict_raw), false);

    // 2. Positive: ABSM non-empty, LAYF empty (pass fallback via PASS.bodies=null to test node ref too)
    const sbRec = C.rebuild(P10.lines, P10.map[mk]).split('\n');
    const a = sbRec.findIndex(l => /let bodies=null,anySil=false/.test(l));
    const b = sbRec.findIndex((l, i) => i > a && /^return \[\{json:/.test(l));
    const bodyObj = { payload: { judge_seat: 'sol62', drv_uncured: 0, verdict_raw: 'BASE' } };
    const fallbackNode = mk === 'Send Back Record' ? 'Panel Cure Check' : (mk === 'Alt Send Back Record' ? 'Alt Seated' : 'R2 Alt Seated');
    let calledFallback = false;
    const outFb = vm.runInNewContext('(function(){\n' + sbRec.slice(a, b + 1).join('\n') + '\n})()', {
      PASS: { alt_needed: false }, B: [], ns: [], tally: {}, errors: [], rows: [], shown: [], __VP3: null,
      KSC: { LIVE: false }, B7: { LIVE: false }, ECF: {}, UNDF: {}, ABSF: {}, B7M: {}, IMPM: {}, MNPM: {}, PABM: {}, KSCM: {}, ACXM: {}, DLUC: {}, SIL: {},
      ABSM: {}, LAYF: { sol62: ['S13'] },
      __oaSkip: () => false, __seatOf: x => JSON.parse(x).payload.judge_seat, __trm: x => x,
      $: (name) => { assert.strictEqual(name, fallbackNode); calledFallback = true; return { first: () => ({ json: { bodies: [JSON.stringify(bodyObj)] } }) }; },
      Object, Array, String, JSON,
    });
    assert.strictEqual(calledFallback, true, mk + ' must call fallback node ' + fallbackNode + ' when PASS.bodies missing');
    assert.strictEqual(JSON.parse(outFb[0].json.bodies[0]).payload.drv_uncured, 1);

    // 3. Joint: BOTH LAYF and ABSM non-empty
    const r10Both = runSendBackRecordTail(P10, mk, { sol62: ['D1 abs'] }, { sol62: ['S13 lay'] });
    assert.strictEqual(r10Both.payload.drv_uncured, 2);
    assert.strictEqual(/AUDIT v58/.test(r10Both.payload.verdict_raw), true);
    assert.strictEqual(/AUDIT v43/.test(r10Both.payload.verdict_raw), true);
    jsEq(r10Both.out.sendback.lay_counted, [{ seat: 'sol62', items: ['S13 lay'] }]);
    jsEq(r10Both.out.sendback.abs_counted, [{ seat: 'sol62', items: ['D1 abs'] }]);

    // 4. Negative: BOTH empty
    const r10Clean = runSendBackRecordTail(P10, mk, {}, {});
    assert.strictEqual(r10Clean.payload.drv_uncured, 0);
    assert.strictEqual(r10Clean.payload.verdict_raw, 'BASE_VERDICT');
    assert.strictEqual(r10Clean.out.alt_needed, false);
    jsEq(r10Clean.out.sendback.lay_counted, []);
  }
});

check('B10.1b. LAY.scan & LAY.cure (LIB[3497]) scope ADV_RK on KEYSTONE/RESULT to header grade token', () => {
  const enf43379 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43379/enforcer_log.json'), 'utf8'));
  const r58778 = enf43379.find(r => r.id === 58778);
  const mS13 = r58778.response_line.match(/CHANGE\s+TO\s*:\s*([\s\S]*?)\s*\|\|\s*([\s\S]*)$/);
  const to58778 = mS13[1].trim(), why58778 = mS13[2].trim();
  const itK = { rule: 'E-LAY', kind: 'send_back', item: r58778.item, line: r58778.flagged_line, lay: { kind: 'KEYSTONE', label: 'D6', nocol: false, adv: true, trial: false } };

  // 1. Live Run 43379 sol62 S13 (58778): Rev 9 UNCURED -> Rev 10 CURED
  const c9 = M9.LAY.cure(itK, { ans: 'CHANGE', to: to58778, why: why58778 }, {}, {});
  const c10 = M10.LAY.cure(itK, { ans: 'CHANGE', to: to58778, why: why58778 }, {}, {});
  assert.strictEqual(c9.status, 'UNCURED');
  assert.strictEqual(c10.status, 'CURED', 'sol62 S13 (KEYSTONE D6 STANDS with "nor broken") must cure in Rev 10: ' + c10.why);

  // 2. LAY.scan on KEYSTONE STANDS containing "neither withdrawn nor broken" (valid [L1] + D6 vs C1, no [L2])
  const r43379 = loadRounds(path.join(ROOT, 'inputs/audit_43379'));
  const kStandsDoc = 'D6 vs C1 (Matthew 1:18): UNDERDETERMINED -- before they came together, she was found with child of the Holy Ghost\n' + to58778;
  assert.strictEqual(M9.LAY.scan(kStandsDoc, r43379, {}).some(x => x.kind === 'KEYSTONE' && x.adv), true, 'Rev 9 scan falsely flags STANDS keystone as adverse');
  assert.strictEqual(M10.LAY.scan(kStandsDoc, r43379, {}).some(x => x.kind === 'KEYSTONE'), false, 'Rev 10 scan must pass STANDS keystone with [L1] & D6 vs C1');

  // 3. Adversarial bold markdown & RESULT HELD / UNDERDETERMINED containing "broken" / "defender wins" prose
  const kBoldStands = '**KEYSTONE:** **D6** -- **STANDS** -- D6 vs C1: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" -- neither withdrawn nor broken.';
  assert.strictEqual(M10.LAY.cure(itK, { ans: 'CHANGE', to: kBoldStands, why: '' }, {}, {}).status, 'CURED');

  const itR = { rule: 'E-LAY', kind: 'send_back', item: 'LAYERS RESULT', line: 'RESULT: CHALLENGER WINS', lay: { kind: 'RESULT', label: 'RESULT', adv: true, trial: false } };
  const rUnd = 'RESULT: UNDERDETERMINED -- D6 vs C1 and D1 vs C1 -- neither proven broken nor does defender wins apply -- [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost".';
  assert.strictEqual(M9.LAY.cure(itR, { ans: 'CHANGE', to: rUnd, why: '' }, {}, {}).status, 'UNCURED');
  assert.strictEqual(M10.LAY.cure(itR, { ans: 'CHANGE', to: rUnd, why: '' }, {}, {}).status, 'CURED');

  // 4. Negative controls: genuine adverse KEYSTONE BROKEN and RESULT DEFENDER/CHALLENGER WINS missing [L2] STILL fail
  const kBad = 'KEYSTONE: D6 -- BROKEN -- D6 vs C1: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" -- DECIDES [L4]: timing excludes it.';
  assert.strictEqual(M10.LAY.cure(itK, { ans: 'CHANGE', to: kBad, why: '' }, {}, {}).status, 'UNCURED');
  assert.strictEqual(M10.LAY.cure(itK, { ans: 'CHANGE', to: kBad, why: '' }, {}, {}).why, 'still missing: no [L2]');
  assert.strictEqual(M10.LAY.scan('D6 vs C1: DEFENDER LINK BROKEN\n' + kBad, {}, {}).some(x => x.kind === 'KEYSTONE' && x.adv), true);

  const kBadBold = '**KEYSTONE:** **D6** (P7) -- **BROKEN** -- D6 vs C1: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost".';
  assert.strictEqual(M10.LAY.cure(itK, { ans: 'CHANGE', to: kBadBold, why: '' }, {}, {}).status, 'UNCURED');

  const rBad = 'RESULT: CHALLENGER WINS -- D6 vs C1 [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost".';
  assert.strictEqual(M10.LAY.cure(itR, { ans: 'CHANGE', to: rBad, why: '' }, {}, {}).status, 'UNCURED');
  assert.strictEqual(M10.LAY.scan('D6 vs C1: DEFENDER LINK BROKEN\n' + rBad, {}, {}).some(x => x.kind === 'RESULT' && x.adv), true);
});

check('B10.2. K-UNX unxLack (LIB[429]) ignores negated lacks ("not missing [L2]") while catching affirmative lacks', () => {
  const kk = ['L1', 'L2', 'L3'];

  // 1. Live Run 43379 sol62 (1301) exact Premise 4 clause (both [L2] & (L2))
  const s62Clause = 'Premise 4: UNEXHIBITED (Galatians 4:4 press left unanswered in meaning; the operative application to Jesus is an absence argument, not missing [L2]).';
  const s62ClauseParens = s62Clause.replace('[L2]', '(L2)');
  assert.deepStrictEqual(Array.from(M9.unxLack(s62Clause, kk).named), ['2']);
  assert.deepStrictEqual(Array.from(M10.unxLack(s62Clause, kk).named), []);
  assert.deepStrictEqual(Array.from(M10.unxLack(s62ClauseParens, kk).named), []);

  // Full kunxLines on Run 43379 sol62 pre-cure CHALLENGER CONCEDED LINKS + Galatians 4:4 pre-S3 ANSWER CHECK + real rounds
  const enf43379 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43379/enforcer_log.json'), 'utf8'));
  const r58588 = enf43379.find(r => r.id === 58588);
  const r58768 = enf43379.find(r => r.id === 58768);
  const origSecMatch = r58588.flagged_line.match(/Your count:\s*([\s\S]*)$/);
  const r43379 = loadRounds(path.join(ROOT, 'inputs/audit_43379'));
  const s62FullDoc = readReason(path.join(ROOT, 'inputs/audit_43379/judge_1301_sol62.md'))
    .replace(/CHALLENGER CONCEDED LINKS: 0[^\n]*/, () => 'CHALLENGER CONCEDED LINKS: 1 -- ' + origSecMatch[1].trim())
    .replace(/ANSWER CHECK:\s*Galatians 4:4\s*--\s*\[DR3\][^\n]*/, () => r58768.flagged_line);
  const k9 = M9.kunxLines(s62FullDoc, r43379);
  const k10 = M10.kunxLines(s62FullDoc, r43379);
  assert.strictEqual(k9.items.some(x => x.link === 'CHALLENGER premise 4'), true, 'Rev 9 must reproduce 58588');
  assert.strictEqual(k10.items.some(x => x.link === 'CHALLENGER premise 4'), false, 'Rev 10 must eliminate 58588');

  // 2. Positive non-lack phrases (must return named: [])
  for (const txt of [
    'not missing [L2]',
    'no missing [L2]',
    'not lacking [L2]',
    'is not a missing [L2]',
    'not absent [L2]',
    'not without [L2]',
    'does not lack [L2]',
    'did not lack [L2]',
    'is not lacking in [L2]',
    'never lacked [L2]',
    'has never lacked [L2]',
    '[L2] is not missing',
    '[L2] layer is not absent',
    '[L2] is not lacking',
  ]) {
    assert.deepStrictEqual(Array.from(M10.unxLack(txt, kk).named), [], 'False trigger on negated lack: ' + txt);
  }

  // 3. Negative controls / genuine lack claims (must STILL return named: ['2'])
  for (const txt of [
    'missing [L2]',
    'lacks [L2]',
    'no [L2]',
    'without [L2]',
    'absent [L2]',
    'exhibits [L1], not [L2]',
    '[L2] is missing',
    '[L2] is not exhibited',
    '[L2] fails',
    'does not show [L2]',
  ]) {
    assert.deepStrictEqual(Array.from(M10.unxLack(txt, kk).named), ['2'], 'Missed affirmative lack: ' + txt);
  }

  // 4. Adversarial mixed clauses
  assert.deepStrictEqual(Array.from(M10.unxLack('not missing [L1], lacking [L2]', kk).named), ['2']);
  assert.deepStrictEqual(Array.from(M10.unxLack('lacks [L1], not missing [L2]', kk).named), ['1']);
});

check('B10.3. pkgGKV (LIB[1448]) eliminates sol S10/S13 false positives across Gate/Alt/R2 callers while catching real misquotes', () => {
  const enf43379 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43379/enforcer_log.json'), 'utf8'));
  const r10 = enf43379.find(r => r.id === 58789);
  const r13 = enf43379.find(r => r.id === 58792);
  const to10 = r10.response_line.match(/CHANGE\s+TO\s*:\s*([\s\S]*?)\s*\|\|/)[1].trim();
  const to13 = r13.response_line.match(/CHANGE\s+TO\s*:\s*([\s\S]*?)\s*\|\|/)[1].trim();

  // Test across Gate Build/Record, Alt Gate Build/Record, R2 Alt Gate Build/Record rebuilt engines!
  const solBase = [
    r10.flagged_line,
    r13.flagged_line,
    'D6 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN (Commitment 7) -- GROUND: [L1] Matthew 1:18 "before they came together"',
    'KEYSTONE: D6 -- BROKEN -- [L1] Matthew 1:18 "before they came together"',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=4 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'RESULT: UNDERDETERMINED',
  ].join('\n');

  const R9 = M9.sbApply2024('sol', solBase, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
    { sid: 'S10', ans: 'CHANGE', line: r10.flagged_line, to: to10 },
    { sid: 'S13', ans: 'CHANGE', line: r13.flagged_line, to: to13 },
  ], {});
  assert.strictEqual(R9.items.filter(x => x.gkv).length, 2, 'Rev 9 must fail S10 and S13 via pkgGKV');

  const R10 = M10.sbApply2024('sol', solBase, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
    { sid: 'S10', ans: 'CHANGE', line: r10.flagged_line, to: to10 },
    { sid: 'S13', ans: 'CHANGE', line: r13.flagged_line, to: to13 },
  ], {});
  assert.strictEqual(R10.items.length, 0, 'Rev 10 must apply S10 and S13 with 0 GKV failures: ' + JSON.stringify(R10.items));
  assert.deepStrictEqual(Array.from(R10.applied), ['S10', 'S13']);

  // Verify parity across Alt Gate Record and R2 Alt Gate Record rebuilds
  for (const [label, fn] of [['Alt Gate Record', M10.sbApplyAlt], ['R2 Alt Gate Record', M10.sbApplyR2]]) {
    const rA = fn('sol', solBase, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
      { sid: 'S10', ans: 'CHANGE', line: r10.flagged_line, to: to10 },
      { sid: 'S13', ans: 'CHANGE', line: r13.flagged_line, to: to13 },
    ], {});
    assert.strictEqual(rA.items.length, 0, label + ' must also apply S10/S13 cleanly');
  }

  // Variant checks: curly double quotes, single quotes, space-before-close-quote, closing quote punctuation at 0-space ref boundary
  for (const cleanLine of [
    to10.replace(/"/g, m => m), // straight baseline
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" -- [CR3] answers: “standing alongside Romans 1:3”; [DR3] answers: “Loin and seed”',
    "D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3 'made of the seed of David according to the flesh' -- [CR3] answers: 'standing alongside Genesis 4:25'; [DR3] answers: 'Another seed'",
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "made of the seed of David" -- [CR3] says: "ends at Romans 1:3 " and [DR3] says: "other"',
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "made of the seed of David" -- [CR3] prose ending at Genesis 4:25"; [DR3] answers: "other"',
  ]) {
    const r = M10.sbApply2024('sol', solBase, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
      { sid: 'S10', ans: 'CHANGE', line: r10.flagged_line, to: cleanLine },
    ], {});
    assert.strictEqual(r.items.length, 0, 'False GKV trigger on clean line: ' + cleanLine.slice(0, 120) + ' -> ' + JSON.stringify(r.items));
  }

  // Positive misquote controls (must STILL trigger pkgGKV!):
  for (const badLine of [
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "completely fabricated bogus wording not in scripture"',
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3"fabricated wording without space after colonverse"',
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3, "fabricated wording after comma separator"',
    'D2 vs C4: UNDERDETERMINED -- GROUND: [CR3] answers: "alongside Genesis 4:25"; [L1] Romans 1:3 "fabricated second quote"',
    'D2 vs C4: UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "unclosed? no look: ... Genesis 4:25"; [DR3] answers: "other"',
  ]) {
    const r = M10.sbApply2024('sol', solBase, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
      { sid: 'S10', ans: 'CHANGE', line: r10.flagged_line, to: badLine },
    ], {});
    assert.strictEqual(r.items.some(x => x.gkv), true, 'pkgGKV failed to catch misquote: ' + badLine);
  }
});

check('B10.4. 6.4e-1b (LIB[1477]) deduplicates sids so APPLIED does not repeat "S4, S14" twice on Run 43379 sol62', () => {
  // Synthetic Run 43379 sol62 reconstruction exercising 6.4e-1b Premise RULING sync from S4 (D4 vs C2) + S14 (CONCEDED LINKS)
  const s62Base = [
    'RESULT: BROKEN',
    'KEYSTONE: D6 -- BROKEN',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (Matthew 1:20 press left unanswered).',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=4 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'D4 vs C2 (Matthew 1:20): DEFENDER LINK BROKEN (Commitment 3) -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"',
    'D6 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN (Commitment 3) -- POINT: P6 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
    'RULING -- defender premise 4 -- UNEXHIBITED',
    'APPLIED: requires fit; so UNEXHIBITED.',
    'RULING -- D4 vs C2 -- DEFENDER LINK BROKEN (Commitment 3)',
    'APPLIED: requires fidelity; so DEFENDER LINK BROKEN (Commitment 3).',
    'RULING -- D6 vs C1 -- DEFENDER LINK BROKEN (Commitment 3)',
    'APPLIED: requires birth account; so DEFENDER LINK BROKEN (Commitment 3).',
    'RULING -- keystone D6 -- BROKEN (Commitment 15)',
    'APPLIED: requires reconciliation; so BROKEN (Commitment 15).',
  ].join('\n');

  const sbChanges = [
    { sid: 'S4', ans: 'CHANGE', line: 'D4 vs C2 (Matthew 1:20): DEFENDER LINK BROKEN (Commitment 3) -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"', to: 'D4 vs C2 (Matthew 1:20): UNDERDETERMINED -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"' },
    { sid: 'S6', ans: 'CHANGE', line: 'D6 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN (Commitment 3) -- POINT: P6 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"', to: 'D6 vs C1 (Matthew 1:18): UNDERDETERMINED -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"' },
    { sid: 'S13', ans: 'CHANGE', line: 'KEYSTONE: D6 -- BROKEN', to: 'KEYSTONE: D6 -- STANDS -- D6 vs C1 [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"' },
    { sid: 'S14', ans: 'CHANGE', line: 'CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (Matthew 1:20 press left unanswered).', to: 'CONCEDED LINKS: 0 -- Premises 1-6 are spared.' },
  ];

  const F0 = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  const R9 = M9.sbApply2024('sol62', s62Base, F0, sbChanges, {});
  const R10 = M10.sbApply2024('sol62', s62Base, F0, sbChanges, {});

  assert.strictEqual(R9.applied.includes('S4, S14'), true, 'Rev 9 must reproduce trailing "S4, S14" duplicate');
  assert.strictEqual(R10.applied.includes('S4, S14'), false, 'Rev 10 must not emit duplicate "S4, S14" in applied');
  assert.deepStrictEqual(Array.from(R10.applied), ['S4', 'S6', 'S13', 'S14', 'RULING (derived)']);
  const p4Line = R10.text.split('\n').find(l => /^RULING -- defender premise 4/.test(l));
  assert.ok(p4Line && p4Line.includes('SPARED (derived by the engine from the updated count after S4, S14; pkgRCD)'), 'Derived RULING text still cites S4, S14 cleanly: ' + p4Line);
});

check('B10.4b. Rev 9 6.4e non-regression under Rev 10 (Run 43362 qwen4max & sol62 RULING sync + Commitment 5 non-doubling)', () => {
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
  const Rq = M10.sbApply2024('qwen4max', qPre, { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 3, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, [
    { sid: 'S16', ans: 'CHANGE', line: qOldCnt, to: qNewCnt },
    { sid: 'G4', ans: 'CHANGE', line: qOldD5, to: qNewD5 },
  ], {});
  assert.strictEqual(Rq.applied.includes('S16, S14'), false);
  const qOut = M10.cureRewrite(mkPanelJson(qPre, 3, 1, [4, 5, 6], [6]), true, Rq, 'qwen4max', { verdict_tag: 'BROKEN' });
  const qRes = JSON.parse(qOut.slice(0, qOut.lastIndexOf('\n}') + 2)).reasoning;
  assert.ok(/RULING -- D5 vs C4 \(Matthew 1:20\) -- UNDERDETERMINED \(derived by the engine/.test(qRes));
  assert.ok(/RULING -- Premise 5 \(LINK 5 = D5\) -- SPARED \(Commitment 5\) \(derived by the engine/.test(qRes));
  assert.strictEqual(qRes.includes('(Commitment 5) (Commitment 5)'), false, 'Doubled Commitment 5 on qwen4max');
  assert.strictEqual(/RULING -- KEYSTONE D6 -- BROKEN/.test(qRes), true, 'Negative control: BROKEN KEYSTONE must stay BROKEN');
  assert.strictEqual(/RULING -- Premise 4 \(LINK 4 = D4\) -- UNEXHIBITED/.test(qRes), true, 'Negative control: still-counted Premise 4 must stay UNEXHIBITED');
  assert.strictEqual(qOut.includes('RULE: K-CNT'), false, 'False K-CNT 58421 must disappear');

  // 2. sol62 43362: S1 + S6 + optional S12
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
    const Rs = M10.sbApply2024('sol62', sPre, { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, its, {});
    const sOut = M10.cureRewrite(mkPanelJson(sPre, 1, 1, [6], [6]), true, Rs, 'sol62', { verdict_tag: 'BROKEN' });
    const sRes = JSON.parse(sOut.slice(0, sOut.lastIndexOf('\n}') + 2)).reasoning;
    const p6Line = sRes.split('\n').find(l => /^RULING -- defender premise 6/.test(l));
    assert.strictEqual(p6Line, 'RULING -- defender premise 6 -- SPARED (Commitment 5; moved to MEETS after S1)', 'sol62 non-doubled Commitment 5 failed');
    assert.ok(/^RULING -- P9, D6 and keystone -- STANDS \(derived by the engine from KEYSTONE D6 STANDS/m.test(sRes), 'sol62 P9 keystone sync failed (withS12=' + withS12 + ')');
    const p9Idx = sRes.split('\n').findIndex(l => /^RULING -- P9, D6 and keystone/.test(l));
    assert.ok(sRes.split('\n')[p9Idx + 4].endsWith('; so STANDS (Commitment 7).'), '6.4e-6 APPLIED tail mismatch');
  }
});

// ============================================================================
// SECTION C: Full 6-Run Historical Non-Regression + Run 43379 Replay Sweep
// ============================================================================
console.log('\n=== SECTION C: 6-Run Historical Non-Regression + Run 43379 Replay Sweep ===');

check('C1. 6-Run sweep (43236, 43279, 43296, 43310, 43362, 43379): zero unexpected regressions', () => {
  const runs = ['43236', '43279', '43296', '43310', '43362', '43379'];
  let filesChecked = 0, kunxDiffs = 0, layDiffs = 0, clrDiffs = 0, agDiffs = 0;

  for (const run of runs) {
    const dir = path.join(ROOT, 'inputs', 'audit_' + run);
    const rounds = loadRounds(dir);
    for (const f of fs.readdirSync(dir).filter(x => x.startsWith('judge_') && x.endsWith('.md')).sort()) {
      filesChecked++;
      const txt = readReason(path.join(dir, f));
      const id = run + '/' + f;

      const g9 = M9.gateAnsGround2024(txt).map(x => x.key);
      const g10 = M10.gateAnsGround2024(txt).map(x => x.key);
      if (JSON.stringify(g9) !== JSON.stringify(g10)) {
        agDiffs++;
        assert.fail('Unexpected gateAnsGround2024 diff on ' + id + ': ' + JSON.stringify(g9) + ' -> ' + JSON.stringify(g10));
      }

      for (const sd of ['DEFENDER', 'CHALLENGER']) {
        const c9 = M9.CLR.read(txt, sd);
        const c10 = M10.CLR.read(txt, sd);
        if (JSON.stringify(c9) !== JSON.stringify(c10)) {
          clrDiffs++;
          assert.fail('Unexpected CLR diff on ' + id + ' (' + sd + ')');
        }
      }

      const l9 = M9.LAY.scan(txt, rounds, {}).map(x => `${x.kind}|${x.label}|${x.adv}`).sort();
      const l10 = M10.LAY.scan(txt, rounds, {}).map(x => `${x.kind}|${x.label}|${x.adv}`).sort();
      if (JSON.stringify(l9) !== JSON.stringify(l10)) {
        layDiffs++;
        assert.ok(id === '43379/judge_1301_sol62.md' || id === '43362/judge_removed_0_sol.md', 'Unexpected LAY.scan diff on ' + id + ': ' + JSON.stringify(l9) + ' -> ' + JSON.stringify(l10));
        if (id === '43379/judge_1301_sol62.md') {
          assert.strictEqual(l9.includes('KEYSTONE|D6|true'), true);
          assert.strictEqual(l10.some(x => x.startsWith('KEYSTONE|')), false);
        } else {
          assert.strictEqual(l9.includes('RESULT|RESULT|true'), true);
          assert.strictEqual(l10.length, 0);
        }
        console.log(`       [10.1b RESCUE] ${id}: ${JSON.stringify(l9)} -> ${JSON.stringify(l10)}`);
      }

      const k9 = M9.kunxLines(txt, rounds).items.map(x => x.link).sort();
      const k10 = M10.kunxLines(txt, rounds).items.map(x => x.link).sort();
      if (JSON.stringify(k9) !== JSON.stringify(k10)) {
        kunxDiffs++;
        console.log(`       [K-UNX DIFF] ${id}: ${JSON.stringify(k9)} -> ${JSON.stringify(k10)}`);
      }
    }
  }
  assert.strictEqual(agDiffs, 0);
  assert.strictEqual(clrDiffs, 0);
  assert.strictEqual(layDiffs, 2, 'Expected exact 10.1b rescues on 43379/sol62 and 43362/sol');
  assert.strictEqual(kunxDiffs, 0, 'Unexpected post-SB K-UNX diffs (sol62 1301 pre-SB 58588 tested in B10.2)');
  console.log(`       Swept ${filesChecked} judge verdicts across 6 runs (ag=${agDiffs}, clr=${clrDiffs}, lay=${layDiffs} [expected 43379/sol62 & 43362/sol rescues], kunx=${kunxDiffs}).`);
});

console.log('\n============================================================');
console.log(`VERIFY REV 10 SUMMARY: passed=${passed} failed=${failed}`);
process.exit(failed ? 1 : 0);
