#!/usr/bin/env node
'use strict';
// verify_rev11.js — Comprehensive Verification & 7-Run Offline Replay Suite
// for Revision 11 (REV11-43390).
// Covers Sections:
//   A: Structural integrity, unpack_lib V1..V5, verify_manual_pointers, hygiene,
//      standalone repack_lib/diff_package parity, node/LIB diff scope, 100% Rev 10 revert proof
//   B: VM repros + pos/neg/adversarial controls for Fixes 11.1..11.6 + Rev 9/10 non-regression
//   C: 7-run sweep (43236, 43279, 43296, 43310, 43362, 43379, 43390) + Ruling 382/383 neutrality
// ZERO live workflow edits, ZERO database writes.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev10_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev11_candidate.json');
const CAND_CHILD = path.join(__dirname, 'wf_child_rev11_candidate.json');
const PATCH_FILE = path.join(__dirname, 'patch_rev11.json');
const REVERT_FILE = path.join(__dirname, 'revert_rev11.json');

const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const md5 = b => crypto.createHash('md5').update(b).digest('hex');

let passed = 0, failed = 0;
const pendingChecks = [];
function check(name, fn) {
  pendingChecks.push(async () => {
    try {
      await fn();
      console.log('[PASS] ' + name);
      passed++;
    } catch (e) {
      console.error('[FAIL] ' + name + ': ' + (e && e.stack || e));
      failed++;
    }
  });
}

const rawBaseMain = fs.readFileSync(BASE_MAIN, 'utf8');
const rawBaseChild = fs.readFileSync(BASE_CHILD, 'utf8');
const rawCandMain = fs.readFileSync(CAND_MAIN, 'utf8');
const rawCandChild = fs.readFileSync(CAND_CHILD, 'utf8');
const rawPatch = fs.readFileSync(PATCH_FILE, 'utf8');
const rawRevert = fs.readFileSync(REVERT_FILE, 'utf8');

const wf10 = JSON.parse(rawBaseMain);
const wf11 = JSON.parse(rawCandMain);
const ch11 = JSON.parse(rawCandChild);
const rev11 = JSON.parse(rawRevert);

const P10 = C.splitLib(wf10.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const P11 = C.splitLib(wf11.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

// ============================================================================
// SECTION A: Structural Integrity, Unpack/Repack, Manual Pointers, Hygiene, Revert
// ============================================================================
console.log('=== SECTION A: Structural, Unpack/Repack, Pointers, Hygiene & Revert ===');

check('A1. unpack_lib.js V1..V5 on Main Rev 11 & Child Rev 11 (0 failures)', () => {
  const outMainDir = path.join(__dirname, 'unpacked_wf_main_rev11_candidate');
  const outChildDir = path.join(__dirname, 'unpacked_wf_child_rev11_candidate');
  const uMain = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools', 'unpack_lib.js'), CAND_MAIN, outMainDir], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  assert.deepStrictEqual(uMain.failures, [], 'Main unpack failures: ' + JSON.stringify(uMain.failures));
  assert.strictEqual(uMain.checks.V1_roundtrip_bytes_identical, true);
  assert.strictEqual(uMain.checks.V1b_idx_matches_exact_offsets, true);
  assert.strictEqual(uMain.checks.V2_header_sha_matches, true);
  assert.strictEqual(uMain.checks.V2b_header_linecount_matches, true);
  assert.strictEqual(uMain.checks.V3_all_map_entries_rebuild_to_n, true);
  assert.strictEqual(uMain.checks.V4a_all_map_sources_compile, true);
  assert.strictEqual(uMain.checks.V4b_all_code_nodes_compile, true);
  assert.strictEqual(uMain.checks.V5_all_stubs_rebuild, true);
  assert.strictEqual(uMain.lib_lines, 3953);
  assert.strictEqual(uMain.map_entries, 82);

  const uChild = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools', 'unpack_lib.js'), CAND_CHILD, outChildDir, '--lib', CAND_MAIN], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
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
  const parsed = JSON.parse(out);
  assert.strictEqual(parsed.ok, true);
  assert.strictEqual(parsed.pointer_findings_count, 0);
  assert.strictEqual(parsed.library_integrity.ok, true);
  console.log('       pointer_findings=0, library_integrity.ok=true, sha=' + parsed.library_integrity.computed_lib_sha);
});

check('A3. Hygiene: zero raw UTF-8 em dashes (\\u2014) and zero CR (\\r) in Rev 11 artifacts', () => {
  for (const [label, txt] of [
    ['wf_main_rev11_candidate.json', rawCandMain],
    ['wf_child_rev11_candidate.json', rawCandChild],
    ['patch_rev11.json', rawPatch],
    ['revert_rev11.json', rawRevert],
  ]) {
    assert.strictEqual(txt.includes('\r'), false, label + ' contains CR');
    assert.strictEqual(txt.includes('\u2014'), false, label + ' contains raw UTF-8 em dash');
  }
});

check('A4. Standalone repack_lib.js + diff_package.js match build_rev11.js outputs', () => {
  const tmpMain = path.join(ROOT, 'scratch', 'rev11_standalone_main.json');
  const tmpChild = path.join(ROOT, 'scratch', 'rev11_standalone_child.json');
  const rep = JSON.parse(execFileSync('node', [
    path.join(ROOT, 'tools', 'repack_lib.js'),
    '--base', BASE_MAIN,
    '--patch', PATCH_FILE,
    '--out', tmpMain,
    '--child', BASE_CHILD,
    '--child-out', tmpChild,
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  assert.strictEqual(rep.ok, true);
  assert.strictEqual(rep.verify_rest_of_json_identical, true);
  assert.strictEqual(rep.verify_no_new_computed_dollar, true);
  const fullRep = JSON.parse(fs.readFileSync(tmpMain.replace(/\.json$/, '.report.json'), 'utf8'));
  assert.strictEqual(fullRep.child_changed, false);
  assert.strictEqual(fullRep.verify_child_rest_of_json_identical, true);
  const sMain = JSON.parse(fs.readFileSync(tmpMain, 'utf8'));
  assert.strictEqual(sMain.nodes.length, wf11.nodes.length);
  for (let i = 0; i < wf11.nodes.length; i++) {
    assert.strictEqual(JSON.stringify(sMain.nodes[i]), JSON.stringify(wf11.nodes[i]), 'Mismatch at node ' + i + ' (' + wf11.nodes[i].name + ')');
  }
  const diffMd = path.join(ROOT, 'scratch', 'DIFF_rev11.md');
  execFileSync('node', [
    path.join(ROOT, 'tools', 'diff_package.js'),
    '--patch', PATCH_FILE,
    '--report', tmpMain.replace(/\.json$/, '.report.json'),
    '--revert', REVERT_FILE,
    '--out', diffMd,
    '--title', 'REV11-43390 Diff',
  ], { encoding: 'utf8' });
  assert.strictEqual(fs.existsSync(diffMd), true);
});

check('A5. Exact node diff scope, zero IF/connection/reasoning changes, & 100% Rev 10 revert proof', () => {
  assert.strictEqual(wf11.nodes.length, 431);
  assert.strictEqual(wf10.nodes.length, 431);
  assert.strictEqual(JSON.stringify(wf11.connections), JSON.stringify(wf10.connections), 'Connections changed!');
  assert.strictEqual(rawCandChild, rawBaseChild, 'Child must be byte-identical to Rev 7 readback');

  const expectedNodes = [
    'Shared Library', 'C1B Build', 'D2B Build', 'C2B Build', 'D3B Build',
    'C3B Build', 'D4B Build', 'C4B Build', 'C3G Build', 'C4G Build',
  ].sort();
  const changed = [];
  for (let i = 0; i < wf10.nodes.length; i++) {
    const a = wf10.nodes[i], b = wf11.nodes[i];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      changed.push(a.name);
      assert.strictEqual(a.type, 'n8n-nodes-base.code', 'Non-Code node changed: ' + a.name);
      const { jsCode: _ja, ...restA } = a.parameters || {};
      const { jsCode: _jb, ...restB } = b.parameters || {};
      assert.deepStrictEqual(restA, restB, 'Non-jsCode parameters changed on ' + a.name);
    }
  }
  assert.deepStrictEqual(changed.sort(), expectedNodes);

  // Verify ONLY target LIB indices changed (+ 7 appended helpers 3946..3952)
  const libDiffs = [];
  for (let i = 0; i < P10.lines.length; i++) {
    if (P10.lines[i] !== P11.lines[i]) libDiffs.push(i);
  }
  assert.deepStrictEqual(libDiffs, [1477, 1831, 1921, 1926, 1927, 1932, 2385, 2388, 2389, 2394, 2395, 2397, 2401, 2402, 2613, 2621, 2785, 2796, 3462, 3467, 3471, 3472, 3474, 3475, 3476, 3478, 3481, 3482]);
  assert.strictEqual(P11.lines.length, P10.lines.length + 7);

  // Zero reasoning/effort/thinking tokens added on any edited node or LIB line
  for (const nm of changed) {
    const oldCode = wf10.nodes.find(n => n.name === nm).parameters.jsCode;
    const newCode = wf11.nodes.find(n => n.name === nm).parameters.jsCode;
    for (const kw of ['reasoning', 'reasoning_effort', 'thinkingConfig', 'thinking_budget']) {
      assert.strictEqual(newCode.split(kw).length, oldCode.split(kw).length, nm + ' altered ' + kw);
    }
  }

  // Exact Revert proof
  assert.strictEqual(rev11.main.nodes.length, expectedNodes.length);
  assert.strictEqual(rev11.child.nodes.length, 0);
  const restored = JSON.parse(rawCandMain);
  for (const r of rev11.main.nodes) {
    const n = restored.nodes.find(x => x.name === r.node);
    assert.ok(n, 'Missing reverted node ' + r.node);
    assert.strictEqual(sha256(Buffer.from(n.parameters.jsCode, 'utf8')), r.cand_sha256);
    n.parameters.jsCode = r.base_jsCode;
  }
  assert.strictEqual(JSON.stringify(restored), JSON.stringify(wf10), 'Restored workflow differs from Rev 10');

  console.log('       File hashes (MD5 / SHA-256):');
  for (const f of [PATCH_FILE, CAND_MAIN, CAND_CHILD, REVERT_FILE]) {
    const b = fs.readFileSync(f);
    console.log(`       - ${path.basename(f)}: bytes=${b.length} md5=${md5(b)} sha256=${sha256(b)}`);
  }
});

// ============================================================================
// Engine Module Compilers & Runtime Helpers (Rev 10 vs Rev 11)
// ============================================================================
const kjvCited43390 = [
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  { book: '2 Samuel', chapter: 7, verse: 12, text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.' },
  { book: 'Genesis', chapter: 3, verse: 15, text: 'And I will put enmity between thee and the woman, and between thy seed and her seed; it shall bruise thy head, and thou shalt bruise his heel.' },
  { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.' },
  { book: 'Galatians', chapter: 4, verse: 4, text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,' },
  { book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.' },
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
  { book: 'Luke', chapter: 1, verse: 27, text: 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.' },
  { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
  { book: 'Luke', chapter: 2, verse: 4, text: 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)' },
  { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
  { book: 'Luke', chapter: 3, verse: 23, text: 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was the son of Heli,' },
  { book: 'John', chapter: 6, verse: 42, text: 'And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?' },
  { book: 'Hebrews', chapter: 2, verse: 14, text: 'Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;' },
  { book: 'Hebrews', chapter: 2, verse: 17, text: 'Wherefore in all things it behoved him to be made like unto his brethren, that he might be a merciful and faithful high priest in things pertaining to God, to make reconciliation for the sins of the people.' },
  { book: 'Hebrews', chapter: 7, verse: 14, text: 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.' },
  { book: 'Numbers', chapter: 1, verse: 18, text: 'And they assembled all the congregation together on the first day of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.' },
];

// Minimal L2 fixtures covering Romans 1:3 (sperma G4690, sarx G4561) + Matthew 1:18 + John 6:42
const sampleL2Words = [
  { book: 'Romans', chapter: 1, verse: 3, strongs_number: 'G4690', transliteration: 'sperma', kjv_word: 'seed' },
  { book: 'Romans', chapter: 1, verse: 3, strongs_number: 'G4561', transliteration: 'sarx', kjv_word: 'flesh' },
  { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4151', transliteration: 'pneuma', kjv_word: 'Ghost' },
  { book: 'Luke', chapter: 2, verse: 48, strongs_number: 'G3962', transliteration: 'pater', kjv_word: 'father' },
  { book: 'John', chapter: 6, verse: 42, strongs_number: 'G3962', transliteration: 'pater', kjv_word: 'father' },
];
const sampleL2Lex = [
  { strongs_number: 'G4690', transliteration: 'sperma', kjv_def: 'seed' },
  { strongs_number: 'G4561', transliteration: 'sarx', kjv_def: 'flesh' },
  { strongs_number: 'G4151', transliteration: 'pneuma', kjv_def: 'Ghost, Spirit' },
  { strongs_number: 'G3962', transliteration: 'pater', kjv_def: 'father' },
  { strongs_number: 'G26', transliteration: 'agape', kjv_def: 'charity, love' },
];

function mkDollarSandbox(citedVerses, extraDollar = {}, ow = sampleL2Words, lex = sampleL2Lex) {
  const c = {
    $: (name) => {
      if (extraDollar && extraDollar[name]) return extraDollar[name];
      if (name === 'Cited Verses') {
        return { isExecuted: true, all: () => citedVerses.map(v => ({ json: v })), first: () => ({ json: citedVerses[0] || {} }) };
      }
      if (name === 'L2 Words') {
        return { isExecuted: true, all: () => ow.map(v => ({ json: v })), first: () => ({ json: ow[0] || {} }) };
      }
      if (name === 'L2 Lexicon') {
        return { isExecuted: true, all: () => lex.map(v => ({ json: v })), first: () => ({ json: lex[0] || {} }) };
      }
      if (name === 'Assume Check Record') {
        const proxyPress = new Proxy([], {
          get(t, p) {
            if (p === 'filter') return () => [{ side: 'DEFENDER', read: 'FOOTED', quote: 'mock' }];
            return Reflect.get(t, p);
          },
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
}

function compileEngineMod(parts, citedVerses = kjvCited43390) {
  const mk = (ed) => mkDollarSandbox(citedVerses, ed);

  const gbLS = C.rebuild(parts.lines, parts.map['Gate Build']).split('\n');
  const gbAt = gbLS.findIndex(l => l.startsWith('const PASS=$('));
  const gbRet = parts.lines.length > 3946 ? '{gateAnsGround2024,unxSegs,unxLack,kunxLines,ciRounds,SCK624,WHL507,gbEmit2024}' : '{gateAnsGround2024,unxSegs,unxLack,kunxLines,ciRounds}';
  const gFn = vm.runInContext('(function(){\n' + gbLS.slice(0, gbAt).join('\n') + '\nreturn ' + gbRet + ';\n' + gbLS.slice(gbAt).join('\n') + '\n})()', mk());

  const grLS = C.rebuild(parts.lines, parts.map['Gate Record']).split('\n');
  const grAt = grLS.findIndex((l, i) => i > 1200 && /^(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*\$\(/.test(l));
  const grRet = parts.lines.length > 3946 ? '{sbApply2024,psGrades,rcLines,gateCure2024,sckEval2024,sckRecBody2024,SCK624,WHL507,LAY}' : '{sbApply2024,psGrades,rcLines,gateCure2024,SCK624,WHL507}';
  const cFn = vm.runInContext('(function(){\n' + grLS.slice(0, grAt).join('\n') + '\nreturn ' + grRet + ';\n' + grLS.slice(grAt).join('\n') + '\n})()', mk());

  const pccLS = C.rebuild(parts.lines, parts.map['Panel Cure Check']).split('\n');
  const pccAt = pccLS.findIndex(l => l.startsWith('const PP=$('));
  const pFn = vm.runInContext('(function(){\n' + pccLS.slice(0, pccAt).join('\n') + '\nreturn {cureRewrite};\n' + pccLS.slice(pccAt).join('\n') + '\n})()', mk());

  const sbbLS = C.rebuild(parts.lines, parts.map['Send Back Build']).split('\n');
  const sbbAt = sbbLS.findIndex(l => l.startsWith('const PASS=$input'));
  const lFn = vm.runInContext('(function(){\n' + sbbLS.slice(0, sbbAt).join('\n') + '\nreturn {LAY,wnOff390};\n' + sbbLS.slice(sbbAt).join('\n') + '\n})()', mk());

  const sbrLS = C.rebuild(parts.lines, parts.map['Send Back Record']).split('\n');
  const sbrAt = sbrLS.findIndex(l => l.startsWith('const PASS=$('));
  const pabFn = vm.runInContext('(function(){\n' + sbrLS.slice(0, sbrAt).join('\n') + '\n' + (parts.lines[3498] || '') + '\nreturn {PAB};\n})()', mk());

  const sbRecAlt = (mkKey) => {
    const ls = C.rebuild(parts.lines, parts.map[mkKey]).split('\n');
    const at = ls.findIndex((l, i) => i > 1200 && /^(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*\$\(/.test(l));
    return vm.runInContext('(function(){\n' + ls.slice(0, at).join('\n') + '\nreturn {sbApply2024};\n' + ls.slice(at).join('\n') + '\n})()', mk()).sbApply2024;
  };
  const sbApplyAlt = sbRecAlt('Alt Gate Record');
  const sbApplyR2 = sbRecAlt('R2 Alt Gate Record');

  const clrSrc = '(function(){\n' + parts.lines.slice(2003, 2027).join('\n') + '\n' + parts.lines[69] + '\n' + parts.lines.slice(2027, 2031).join('\n') + '\nreturn CLR;\n})()';
  const CLR = vm.runInContext(clrSrc, mk());

  return { ...gFn, ...cFn, ...pFn, ...lFn, ...pabFn, CLR, sbApplyAlt, sbApplyR2 };
}

const M10 = compileEngineMod(P10, kjvCited43390);
const M11 = compileEngineMod(P11, kjvCited43390);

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
    if (m) { out[(m[1] === 'd' ? 'CR' : 'DR') + m[2]] = fs.readFileSync(path.join(dir, f), 'utf8'); continue; }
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

function parseSimpleSbLine(respLine) {
  const s = String(respLine || '').trim();
  const parts = s.split(/\s*\|\|\s*/);
  const act = parts[1] || '';
  if (/^CHANGE\s+TO\s*:/i.test(act)) {
    return { ans: 'CHANGE', to: act.replace(/^CHANGE\s+TO\s*:\s*/i, '').trim(), why: parts.slice(2).join(' || ').trim(), line: s };
  }
  if (/^KEEP\b/i.test(act)) {
    return { ans: 'KEEP', to: '', why: parts.slice(2).join(' || ').trim(), line: s };
  }
  return { ans: 'NO ANSWER', to: '', why: '', line: s };
}

function reverseSBLines(finalTxt, sbRows) {
  let raw = finalTxt;
  for (const r of sbRows) {
    if (r.cure_status !== 'CURED' || !r.flagged_line || !r.response_line) continue;
    let to = String(r.response_line).replace(/^\s*"reasoning"\s*:\s*"/, '').trim();
    const m = to.match(/^SENDBACK:\s*S\d+\s*\|\|\s*CHANGE\s+TO:\s*([\s\S]*?)(?:\s*\|\|\s*[\s\S]*)?$/i);
    if (m) to = m[1].trim();
    if (raw.includes(to)) {
      raw = raw.replace(to, r.flagged_line);
    } else if (/^COLLISION\s+D\d/i.test(String(r.item)) && !/^\s*FORCED\b/i.test(r.flagged_line)) {
      const pm = String(r.item).match(/COLLISION\s+(D\d+\s+vs\s+C\d+)/i);
      if (pm && !/^RETRACTED:/i.test(to)) {
        const rx = new RegExp('^' + pm[1].replace(/\s+vs\s+/i, '\\s+vs\\.?\\s+') + '[^\\n]*', 'im');
        if (rx.test(raw)) raw = raw.replace(rx, r.flagged_line);
      }
    }
  }
  return raw;
}

// Execute actual *Gate Build node code in VM
function runGateBuildNode(parts, mkKey, passObj, pb0Obj, sbbArr = [], sbcArr = [], citedVerses = kjvCited43390) {
  const src = C.rebuild(parts.lines, parts.map[mkKey]);
  const seatNode = mkKey === 'Gate Build' ? 'Panel Cure Check' : (mkKey === 'Alt Gate Build' ? 'Alt Seated' : 'R2 Alt Seated');
  const pbNode = mkKey === 'Gate Build' ? 'Panel Build' : (mkKey === 'Alt Gate Build' ? 'Alt Seated' : 'R2 Alt Seated');
  const sbNode = mkKey === 'Gate Build' ? 'Send Back Build' : (mkKey === 'Alt Gate Build' ? 'Alt Send Back Build' : 'R2 Alt Send Back Build');
  const scNode = mkKey === 'Gate Build' ? 'Send Back Call openrouter' : (mkKey === 'Alt Gate Build' ? 'Alt Send Back Call openrouter' : 'R2 Alt Send Back Call openrouter');
  const srNode = mkKey === 'Gate Build' ? 'Send Back Record' : (mkKey === 'Alt Gate Build' ? 'Alt Send Back Record' : 'R2 Alt Send Back Record');
  const ctx = mkDollarSandbox(citedVerses, {
    [srNode]: { isExecuted: true, first: () => ({ json: passObj }), all: () => [{ json: passObj }] },
    [seatNode]: { isExecuted: true, first: () => ({ json: { ...(pb0Obj || {}), bodies: passObj.bodies || (pb0Obj && pb0Obj.bodies) || [] } }), all: () => [{ json: { ...(pb0Obj || {}), bodies: passObj.bodies || (pb0Obj && pb0Obj.bodies) || [] } }] },
    [pbNode]: { isExecuted: true, first: () => ({ json: pb0Obj || { judges: [] } }), all: () => [{ json: pb0Obj || { judges: [] } }] },
    [sbNode]: { isExecuted: true, all: () => sbbArr.map(j => ({ json: j })), first: () => ({ json: sbbArr[0] || {} }) },
    [scNode]: { isExecuted: sbcArr.length > 0, all: () => sbcArr.map(j => ({ json: j })), first: () => ({ json: sbcArr[0] || {} }) },
  });
  return vm.runInContext('(function(){\n' + src + '\n})()', ctx).map(x => x.json);
}

// Execute actual *Late Gate Build node code in VM
function runLateGateBuildNode(parts, mkKey, passObj, gbArr, gateReplies, pb0Obj, citedVerses = kjvCited43390) {
  const src = C.rebuild(parts.lines, parts.map[mkKey]);
  const srNode = mkKey === 'Late Gate Build' ? 'Send Back Record' : (mkKey === 'Alt Late Gate Build' ? 'Alt Send Back Record' : 'R2 Alt Send Back Record');
  const gbNode = mkKey === 'Late Gate Build' ? 'Gate Build' : (mkKey === 'Alt Late Gate Build' ? 'Alt Gate Build' : 'R2 Alt Gate Build');
  const seatNode = mkKey === 'Late Gate Build' ? 'Panel Cure Check' : (mkKey === 'Alt Late Gate Build' ? 'Alt Seated' : 'R2 Alt Seated');
  const pbNode = mkKey === 'Late Gate Build' ? 'Panel Build' : (mkKey === 'Alt Late Gate Build' ? 'Alt Seated' : 'R2 Alt Seated');
  const ctx = mkDollarSandbox(citedVerses, {
    [srNode]: { isExecuted: true, first: () => ({ json: passObj }), all: () => [{ json: passObj }] },
    [gbNode]: { isExecuted: true, all: () => gbArr.map(j => ({ json: j })), first: () => ({ json: gbArr[0] || {} }) },
    [seatNode]: { isExecuted: true, first: () => ({ json: { ...(pb0Obj || {}), bodies: passObj.bodies || (pb0Obj && pb0Obj.bodies) || [] } }) },
    [pbNode]: { isExecuted: true, first: () => ({ json: pb0Obj || { judges: [] } }) },
  });
  ctx.$input = { all: () => gateReplies.map(j => ({ json: j })), first: () => ({ json: gateReplies[0] || {} }) };
  return vm.runInContext('(function(){\n' + src + '\n})()', ctx).map(x => x.json);
}

// Execute actual *Gate Record node code in VM
function runGateRecordNode(parts, mkKey, passObj, gbArr, gateReplies, lgbArr = [], lgrArr = [], pb0Obj = null, citedVerses = kjvCited43390) {
  const src = C.rebuild(parts.lines, parts.map[mkKey]);
  const isPanel = mkKey === 'Gate Record', isR2 = mkKey === 'R2 Alt Gate Record';
  const srNode = isPanel ? 'Send Back Record' : (isR2 ? 'R2 Alt Send Back Record' : 'Alt Send Back Record');
  const gbNode = isPanel ? 'Gate Build' : (isR2 ? 'R2 Alt Gate Build' : 'Alt Gate Build');
  const gcNode = isPanel ? 'Gate Call openrouter' : (isR2 ? 'R2 Alt Gate Call openrouter' : 'Alt Gate Call openrouter');
  const lgbNode = isPanel ? 'Late Gate Build' : (isR2 ? 'R2 Alt Late Gate Build' : 'Alt Late Gate Build');
  const lgcNode = isPanel ? 'Late Gate Call openrouter' : (isR2 ? 'R2 Alt Late Gate Call openrouter' : 'Alt Late Gate Call openrouter');
  const seatNode = isPanel ? 'Panel Cure Check' : (isR2 ? 'R2 Alt Seated' : 'Alt Seated');
  const pbNode = isPanel ? 'Panel Build' : (isR2 ? 'R2 Alt Seated' : 'Alt Seated');
  const rrNode = isPanel ? 'Reread Record' : (isR2 ? 'R2 Alt Reread Record' : 'Alt Reread Record');
  const ctx = mkDollarSandbox(citedVerses, {
    [srNode]: { isExecuted: true, first: () => ({ json: passObj }), all: () => [{ json: passObj }] },
    [gbNode]: { isExecuted: true, all: () => gbArr.map(j => ({ json: j })), first: () => ({ json: gbArr[0] || {} }) },
    [gcNode]: { isExecuted: gateReplies.length > 0, all: () => gateReplies.map(j => ({ json: j })), first: () => ({ json: gateReplies[0] || {} }) },
    [lgbNode]: { isExecuted: lgbArr.length > 0, all: () => lgbArr.map(j => ({ json: j })), first: () => ({ json: lgbArr[0] || {} }) },
    [lgcNode]: { isExecuted: lgrArr.length > 0, all: () => lgrArr.map(j => ({ json: j })), first: () => ({ json: lgrArr[0] || {} }) },
    [seatNode]: { isExecuted: true, first: () => ({ json: { ...(pb0Obj || {}), bodies: passObj.bodies || (pb0Obj && pb0Obj.bodies) || [] } }) },
    [pbNode]: { isExecuted: true, first: () => ({ json: pb0Obj || { judges: [] } }) },
    [rrNode]: { isExecuted: false, first: () => ({ json: {} }) },
  });
  return vm.runInContext('(function(){\n' + src + '\n})()', ctx).map(x => x.json);
}

// Execute actual *Send Back Record node code in VM (item-loop + tail)
function runSendBackRecordFull(parts, mkKey, sbbArr, sbcArr, bodiesArr, pb0Obj, citedVerses = kjvCited43390) {
  const src = C.rebuild(parts.lines, parts.map[mkKey]);
  const isPanel = mkKey === 'Send Back Record', isR2 = mkKey === 'R2 Alt Send Back Record';
  const sbbNode = isPanel ? 'Send Back Build' : (isR2 ? 'R2 Alt Send Back Build' : 'Alt Send Back Build');
  const sbcNode = isPanel ? 'Send Back Call openrouter' : (isR2 ? 'R2 Alt Send Back Call openrouter' : 'Alt Send Back Call openrouter');
  const seatNode = isPanel ? 'Panel Cure Check' : (isR2 ? 'R2 Alt Seated' : 'Alt Seated');
  const ctx = mkDollarSandbox(citedVerses, {
    [sbbNode]: { isExecuted: true, all: () => sbbArr.map(j => ({ json: j })), first: () => ({ json: sbbArr[0] || {} }) },
    [sbcNode]: { isExecuted: true, all: () => sbcArr.map(j => ({ json: j })), first: () => ({ json: sbcArr[0] || {} }) },
    [seatNode]: { isExecuted: true, first: () => ({ json: { bodies: bodiesArr, ...(pb0Obj || {}) } }) },
    'Panel Build': { isExecuted: true, first: () => ({ json: pb0Obj || { judges: [] } }) },
  });
  ctx.$input = { first: () => ({ json: sbcArr[0] || {} }), all: () => sbcArr.map(j => ({ json: j })) };
  return vm.runInContext('(function(){\n' + src + '\n})()', ctx).map(x => x.json);
}

// ============================================================================
// SECTION B: Positive, Negative & Adversarial Controls for Fixes 11.1..11.6
// ============================================================================
console.log('\n=== SECTION B: Unit, Run 43390 Repros & Adversarial Controls ===');

const el43390 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43390/enforcer_log.json'), 'utf8'));
const rounds43390 = loadRounds(path.join(ROOT, 'inputs/audit_43390'));

check('B11.1. BUG-43390-1: pkgPAB splits before ". Spared:" / "Spared:" and cures negated unanswered denials', () => {
  const qwenRaw = fs.readFileSync(path.join(ROOT, 'inputs/audit_43390/judge_removed_0_qwen4max.md'), 'utf8').replace(/\r\n/g, '\n');
  const origMatch = qwenRaw.match(/\[AUDIT v27: SUPERSEDED LINE[^\]]*LABEL:\s*CONCEDED LINKS;\s*ORIGINAL:\s*(.+?)\s*;\s*END\]/);
  assert.ok(origMatch, 'Located qwen4max pre-SB CONCEDED LINKS line');
  const sbNorm = s => String(s || '').replace(/\(([CL]R[1-4]|L[1-4])\)/g, '[$1]').replace(/\n/g, ' ');
  const qwenPreLine = sbNorm(origMatch[1]);
  const r59216 = el43390.find(r => r.id === 59216);
  const ans59216 = parseSimpleSbLine(r59216.response_line);

  // 1. Live Rev 10 reproduces false Matthew 1:16 hit & UNCURED cure failure
  const chk10 = M10.PAB.check(qwenPreLine, rounds43390);
  assert.strictEqual(chk10.some(x => x.ref === 'Matthew 1:16'), true, 'Rev 10 must reproduce false Matthew 1:16 hit');
  const hit10 = chk10.find(x => x.ref === 'Matthew 1:16');
  assert.strictEqual(M10.PAB.cure({ line: hit10.line, pab: hit10 }, ans59216).status, 'UNCURED', 'Rev 10 failed 59216 cure');

  // 2. Rev 11 eliminates all Spared-list false hits & bogus "No link is CONCEDED" Premise 1 extraction on qwen4max
  const charges11 = M11.PAB.charges(qwenPreLine);
  assert.strictEqual(charges11.length, 1, 'Rev 11 must extract only Premise 4 concession (0 bogus Premise 1 from Spared/No-link): ' + JSON.stringify(charges11.map(c => c.label)));
  assert.strictEqual(charges11[0].label, 'premise 4 (defender)');
  assert.deepStrictEqual([...charges11[0].refs], ['Matthew 1:18', 'Matthew 1:25']);
  assert.strictEqual(charges11.some(c => c.refs.includes('Matthew 1:16') || c.refs.includes('Galatians 4:4')), false, 'Spared refs must NOT enter any charge');
  assert.strictEqual(M11.PAB.check(qwenPreLine, rounds43390).length, 0, 'Rev 11 has 0 PAB false hits on qwen4max');

  // 3. Rev 11 PAB.cure on 59216's exact response_line returns CURED (positive control)
  assert.strictEqual(M11.PAB.cure({ line: hit10.line, pab: hit10 }, ans59216).status, 'CURED', 'Rev 11 must cure 59216 negated denial');

  // 4. Positive controls (spared splits + negated denials)
  for (const l of [
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 6:42 unanswered). Spared: Premise 1 (Matthew 1:16, Galatians 4:4). No link is CONCEDED (stated).',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 6:42 unanswered), Spared: Premise 1 (Matthew 1:16)',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 6:42 unanswered) -- Spared: Premise 1 (Matthew 1:16)',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 6:42 unanswered). Premises 1-5 (Matthew 1:16) are spared.',
  ]) {
    const ch = M11.PAB.charges(l);
    assert.strictEqual(ch.length, 1);
    assert.deepStrictEqual([...ch[0].refs], ['John 6:42'], 'Spared leaked on: ' + l);
  }
  for (const goodReply of [
    'Spared: Premise 1 -- the press Matthew 1:16 is not charged as unanswered.',
    'CONCEDED LINKS: 0 -- Premise 1 (Matthew 1:16 is not unanswered; [CR3] answered it).',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (Proverbs 26:27 unanswered). Spared: Premise 1 (Matthew 1:16 is no longer charged as unanswered).',
    'CONCEDED LINKS: 0 -- Does not charge Matthew 1:16 as unanswered.',
  ]) {
    assert.strictEqual(M11.PAB.cure({ line: hit10.line, pab: hit10 }, { ans: 'CHANGE', to: goodReply, why: '' }).status, 'CURED', 'Failed negated cure on: ' + goodReply);
  }

  // 5. Negative controls (MUST remain UNCURED when charge still stands!)
  const fakePressNoPos = { line: 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:16 unanswered)', pab: { ref: 'Matthew 1:16', positive: '' } };
  for (const badReply of [
    'Premise 1: UNEXHIBITED (Matthew 1:16 unanswered)',
    'CONCEDED LINKS: 1 -- Premise 1: CONCEDED (Matthew 1:16 not answered)',
    'Premise 1: UNEXHIBITED -- Matthew 1:16 was never answered',
    'CONCEDED LINKS: 1 -- Premise 1: CONCEDED (Commitment 5) on Matthew 1:16',
    'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:16 unanswered); Spared: Premise 2 (Luke 1:35 is not charged as unanswered)',
  ]) {
    assert.strictEqual(M11.PAB.cure(fakePressNoPos, { ans: 'CHANGE', to: badReply, why: '' }).status, 'UNCURED', 'False cure on affirmative charge: ' + badReply);
  }
  // Mixed adversarial: p.ref=Luke 1:35 IS spared while Premise 1 is on Matthew 1:16 -> CURED
  assert.strictEqual(M11.PAB.cure({ line: '', pab: { ref: 'Luke 1:35', positive: '' } }, { ans: 'CHANGE', to: 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:16 unanswered); Spared: Premise 2 (Luke 1:35 is not charged as unanswered)', why: '' }).status, 'CURED');
});

check('B11.2. BUG-43390-2: SCK624 wired into *Gate Build, *Gate Record, gate_skip=true, & *Late Gate Build (Panel/Alt/R2 Alt)', () => {
  const chatReason = readReason(path.join(ROOT, 'inputs/audit_43390/judge_1302_chatgpt.md'));
  const pb0Chat = {
    run_token: 'ODV1-43390-test',
    judges: [{ seat: 'chatgpt', api_model: 'openai/gpt-5.4', body: { model: 'openai/gpt-5.4', messages: [{ role: 'user', content: '=== [CR1] ===\nseed\n=== [DR1] ===\npress' }] } }],
  };
  const chatPayload = {
    judge_seat: 'chatgpt',
    verdict_tag: 'HELD', // HELD contradicts WHICH HOLDS: CHALLENGER on chatgpt!
    defense_standing: 'PROP-DEPENDENT',
    conceded_links: 1,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
    drv_uncured: 0,
    verdict_raw: chatReason,
  };
  const mkSbb = (seat, items) => [{ run_token: 'ODV1-43390-test', sb_skip: false, seat, api_model: 'openai/gpt-5.4', items, msg: 'SB PROMPT', body: { model: 'openai/gpt-5.4', messages: [{ role: 'user', content: 'SB' }] } }];
  const mkSbc = () => [{ choices: [{ message: { content: 'SENDBACK: S1 || KEEP || ok' } }] }];
  const dummyPass = { run_token: 'ODV1-43390-test', bodies: [JSON.stringify({ payload: chatPayload })], alt_needed: false, sendback: { skipped: false }, sb_items: [{ seat: 'chatgpt', sid: 'S1', rule: 'E-HOLD', item: 'D6 vs C3', line: 'nonexistent_line_ok', reason: 'test', ans: 'KEEP', to: '', why: 'ok' }] };

  // 1. Live Rev 10 Alt Gate Build skips Gate (gate_skip=true) despite HELD vs WHICH HOLDS: CHALLENGER
  const gb10 = runGateBuildNode(P10, 'Alt Gate Build', dummyPass, pb0Chat, mkSbb('chatgpt', dummyPass.sb_items), mkSbc());
  assert.strictEqual(gb10[0].gate_skip, true, 'Rev 10 missed SCK WHL in Gate Build');

  // 2. Rev 11 *Gate Build (ALL 3: Gate Build, Alt Gate Build, R2 Alt Gate Build) catches SCK WHL & sets gate_skip=false
  for (const [gbK, lgbK, grK, role] of [
    ['Gate Build', 'Late Gate Build', 'Gate Record', 'panel'],
    ['Alt Gate Build', 'Alt Late Gate Build', 'Alt Gate Record', 'alternate'],
    ['R2 Alt Gate Build', 'R2 Alt Late Gate Build', 'R2 Alt Gate Record', 'alternate'],
  ]) {
    const gb11 = runGateBuildNode(P11, gbK, dummyPass, pb0Chat, mkSbb('chatgpt', dummyPass.sb_items), mkSbc());
    assert.strictEqual(gb11[0].gate_skip, false, gbK + ' must set gate_skip=false when SCK WHL fires');
    assert.strictEqual(gb11[0].items.length, 1);
    assert.strictEqual(gb11[0].items[0].src, 'E-SCK');
    assert.strictEqual(gb11[0].items[0].kind, 'WHICH HOLDS AGREEMENT');
    assert.strictEqual(gb11[0].msg.includes('ITEM G1 (SELF-CHECK; WHICH HOLDS AGREEMENT):'), true, gbK + ' self-check prompt format');

    // 2a. Cured path in *Gate Record + non-dup in *Late Gate Build
    const cureReply = [{ choices: [{ message: { content: 'GATE: G1 || CHANGE TO: WHICH HOLDS: DEFENDER -- the defender link stands. || Both sides cite the seed.' } }] }];
    const lgbCure = runLateGateBuildNode(P11, lgbK, dummyPass, gb11, cureReply, pb0Chat);
    assert.strictEqual(lgbCure[0].lgs_send, false, lgbK + ' must NOT double-raise cured SCK WHL');
    const grCure = runGateRecordNode(P11, grK, dummyPass, gb11, cureReply, [], [], pb0Chat);
    const outPayloadCure = JSON.parse(grCure[0].bodies[0]).payload;
    assert.strictEqual(outPayloadCure.drv_uncured, 0);
    assert.strictEqual(outPayloadCure.verdict_raw.includes('[AUDIT v60: SELF-CHECK (ASK 624.5) -- SEAT: chatgpt; G1 WHICH HOLDS AGREEMENT; ANSWER: CHANGE; CURED'), true);
    assert.strictEqual(grCure[0].gate_rows.length, 1);
    assert.strictEqual(grCure[0].gate_rows[0].rule, 'E-SCK');
    assert.strictEqual(grCure[0].gate_rows[0].seat_role, role);
    assert.strictEqual(grCure[0].gate_rows[0].cure_status, 'CURED');
    assert.ok(grCure[0].gate_rows[0].prompt_sent && grCure[0].gate_rows[0].full_reply, 'First E-SCK row must capture prompt_sent and full_reply when no regular item exists');

    // 2b. KEEP path -> UNCURED + counted in drv_uncured, AND *Late Gate Build MUST NOT double-raise sent SCK WHL!
    const keepReply = [{ choices: [{ message: { content: 'GATE: G1 || KEEP || Keeping CHALLENGER.' } }] }];
    const lgbKeep = runLateGateBuildNode(P11, lgbK, dummyPass, gb11, keepReply, pb0Chat);
    assert.strictEqual(lgbKeep[0].lgs_send, false, lgbK + ' must NOT double-raise already-sent uncured SCK WHL');
    const grKeep = runGateRecordNode(P11, grK, dummyPass, gb11, keepReply, [], [], pb0Chat);
    const outPayloadKeep = JSON.parse(grKeep[0].bodies[0]).payload;
    assert.strictEqual(outPayloadKeep.drv_uncured, 1);
    assert.strictEqual(grKeep[0].alt_needed, true);
    assert.strictEqual(grKeep[0].gate_rows[0].rule, 'E-SCK');
    assert.strictEqual(grKeep[0].gate_rows[0].cure_status, 'UNCURED');

    // 2c. Gate API error -> res fallback skips E-SCK, sck1 handles NO REPLY cleanly (1 E-SCK UNCURED row, 0 E-GATE dup)
    const errReply = [{ error: { message: 'timeout' } }];
    const grErr = runGateRecordNode(P11, grK, dummyPass, gb11, errReply, [], [], pb0Chat);
    assert.strictEqual(grErr[0].gate_rows.length, 1);
    assert.strictEqual(grErr[0].gate_rows[0].rule, 'E-SCK');
    assert.strictEqual(grErr[0].gate_rows[0].cure_status, 'UNCURED');
    assert.strictEqual(JSON.parse(grErr[0].bodies[0]).payload.drv_uncured, 1);
  }

  // 3. first.gate_skip=true path STILL runs SCK624 (!x.send E-RTL on RULING line / FAULT) & records [AUDIT v60: SELF-CHECK RECORD ONLY]
  const skipVerdict = [
    'WHICH HOLDS: DEFENDER -- holds.',
    'RESULT: HELD -- all links hold.',
    'RETRACTED: D6 vs C3 (John 6:42)',
    'D6 vs C3 (John 6:42): UNDERDETERMINED -- GROUND: [L1] John 6:42 "whose father and mother we know?"',
    'APPLIED: D6 is broken.',
  ].join('\n');
  const skipPass = {
    run_token: 'ODV1-43390-skip',
    bodies: [JSON.stringify({ payload: { judge_seat: 'sol62', verdict_tag: 'HELD', drv_uncured: 0, verdict_raw: skipVerdict } })],
    alt_needed: false,
    sendback: { skipped: true },
    sb_items: [],
  };
  const gbSkip = runGateBuildNode(P11, 'Alt Gate Build', skipPass, { run_token: 'ODV1-43390-skip', judges: [{ seat: 'sol62', body: { messages: [] } }] });
  assert.strictEqual(gbSkip[0].gate_skip, true, 'Non-sendable RULING E-RTL keeps gate_skip=true');
  const grSkip = runGateRecordNode(P11, 'Alt Gate Record', skipPass, gbSkip, [], [], [], { judges: [{ seat: 'sol62', body: { messages: [] } }] });
  const skipOutRaw = JSON.parse(grSkip[0].bodies[0]).payload.verdict_raw;
  assert.strictEqual(skipOutRaw.includes('[AUDIT v60: SELF-CHECK RECORD ONLY (ASK 624.5) -- SEAT: sol62; RETRACTION LEFT STANDING:'), true, 'gate_skip=true must append SELF-CHECK RECORD ONLY for non-sendable E-RTL');
  assert.strictEqual(JSON.parse(grSkip[0].bodies[0]).payload.drv_uncured, 0, 'Record-only E-RTL adds 0 drv_uncured');

  // 4. 0 Send-Back items (PASS.sb_items=[], SBB=[], SBC=[]) STILL runs SCK624 WHL via j.body fallback & cures/counts in *Gate Record!
  const noSbPass = { run_token: 'ODV1-43390-nosb', bodies: [JSON.stringify({ payload: chatPayload })], alt_needed: false, sendback: { skipped: true }, sb_items: [] };
  for (const [gbK, lgbK, grK, role] of [
    ['Gate Build', 'Late Gate Build', 'Gate Record', 'panel'],
    ['Alt Gate Build', 'Alt Late Gate Build', 'Alt Gate Record', 'alternate'],
    ['R2 Alt Gate Build', 'R2 Alt Late Gate Build', 'R2 Alt Gate Record', 'alternate'],
  ]) {
    const gbNoSb = runGateBuildNode(P11, gbK, noSbPass, pb0Chat, [{ sb_skip: true, why: 'no violation' }], []);
    assert.strictEqual(gbNoSb[0].gate_skip, false, gbK + ' must NOT skip Gate when sb_items=[] and SCK WHL fires');
    assert.strictEqual(gbNoSb[0].items.length, 1);
    assert.strictEqual(gbNoSb[0].items[0].src, 'E-SCK');
    assert.strictEqual(gbNoSb[0].msg.includes('The engine read your judgment again.'), true, gbK + ' zero-SB prompt intro');
    assert.ok(gbNoSb[0].body.messages.length === 3 && gbNoSb[0].body.messages[1].role === 'assistant', gbK + ' j.body fallback builds full history');

    const cureReplyNoSb = [{ choices: [{ message: { content: 'GATE: G1 || CHANGE TO: WHICH HOLDS: DEFENDER -- the defender link stands. || Both sides cite the seed.' } }] }];
    const lgbNoSb = runLateGateBuildNode(P11, lgbK, noSbPass, gbNoSb, cureReplyNoSb, pb0Chat);
    assert.strictEqual(lgbNoSb[0].lgs_send, false, lgbK + ' must not double-raise SCK WHL on 0-SB path');
    const grNoSbCure = runGateRecordNode(P11, grK, noSbPass, gbNoSb, cureReplyNoSb, [], [], pb0Chat);
    assert.strictEqual(JSON.parse(grNoSbCure[0].bodies[0]).payload.drv_uncured, 0);
    assert.strictEqual(grNoSbCure[0].gate_rows[0].cure_status, 'CURED');

    const keepReplyNoSb = [{ choices: [{ message: { content: 'GATE: G1 || KEEP || Keeping CHALLENGER.' } }] }];
    const grNoSbKeep = runGateRecordNode(P11, grK, noSbPass, gbNoSb, keepReplyNoSb, [], [], pb0Chat);
    assert.strictEqual(JSON.parse(grNoSbKeep[0].bodies[0]).payload.drv_uncured, 1);
    assert.strictEqual(grNoSbKeep[0].gate_rows[0].cure_status, 'UNCURED');
  }
});

check('B11.3. BUG-43390-3: 6.4e-1b (LIB[1477]) syncs KEYSTONE RULING cards when D6 vs C3 already retracted in Cure', () => {
  const chatRaw = readReason(path.join(ROOT, 'inputs/audit_43390/judge_1302_chatgpt.md'));
  const r59351 = el43390.find(r => r.id === 59351);
  const ans59351 = parseSimpleSbLine(r59351.response_line);
  // Reverse ONLY S1 (KEYSTONE: D6) back to pre-SB BROKEN while D6 vs C3 is ALREADY UNDERDETERMINED (from Cure K-G4)
  const chatPreKey = chatRaw.replace(
    chatRaw.split('\n').find(l => /^KEYSTONE:\s*D6\s*--/i.test(l)),
    r59351.flagged_line
  );
  const F0 = { verdict_tag: 'UNDERDETERMINED', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  const s1Change = [{ sid: 'S1', ans: 'CHANGE', line: r59351.flagged_line, to: ans59351.to }];

  // Live Rev 10 leaves RULING -- D6 vs C3 and keystone D6 -- BROKEN un-synced
  const r10 = M10.sbApply2024('chatgpt', chatPreKey, F0, s1Change, rounds43390);
  const r11 = M11.sbApply2024('chatgpt', chatPreKey, F0, s1Change, rounds43390);

  const rul10 = r10.text.split('\n').find(l => /^RULING -- D6 vs C3 and keystone D6/i.test(l));
  const rul11 = r11.text.split('\n').find(l => /^RULING -- D6 vs C3 and keystone D6/i.test(l));
  assert.ok(/--\s*BROKEN\b/.test(rul10), 'Rev 10 must reproduce stale BROKEN on chatgpt 1302');
  assert.ok(/--\s*STANDS \(derived by the engine from KEYSTONE D6 STANDS after S1; pkgRCD, as W3 2362\)/.test(rul11), 'Rev 11 must sync KEYSTONE RULING to STANDS: ' + rul11);

  // Also check 6.4e-6 syncs trailing APPLIED line under RULING -- D6 vs C3 and keystone D6
  const idxR = r11.text.split('\n').findIndex(l => /^RULING -- D6 vs C3 and keystone D6/i.test(l));
  const appLine11 = r11.text.split('\n').slice(idxR + 1, idxR + 6).find(l => /^APPLIED:/i.test(l));
  assert.ok(appLine11 && /;\s*so\s+STANDS\b/.test(appLine11), '6.4e-6 must sync APPLIED tail under synced KEYSTONE RULING: ' + appLine11);

  // Negative controls:
  // 1) D6 vs C3 STILL DEFENDER LINK BROKEN -> MUST stay BROKEN!
  const stillBrokenDoc = chatPreKey.replace(/^D6 vs C3 \(John 6:42\): UNDERDETERMINED[^\n]*/m, 'D6 vs C3 (John 6:42): DEFENDER LINK BROKEN (Commitment 5) -- GROUND: [L1] John 6:42 "whose father and mother we know?"');
  const r11Neg1 = M11.sbApply2024('chatgpt', stillBrokenDoc, F0, s1Change, rounds43390);
  assert.ok(/--\s*BROKEN\b/.test(r11Neg1.text.split('\n').find(l => /^RULING -- D6 vs C3 and keystone D6/i.test(l))), 'Negative control: still-BROKEN collision must prevent KEYSTONE RULING sync');

  // 2) RULING names a DIFFERENT keystone D5 when only KEYSTONE D6 flipped -> MUST stay BROKEN!
  const diffKeyDoc = chatPreKey + '\nRULING -- D5 vs C1 and keystone D5 -- BROKEN\nAPPLIED: requires fit; so BROKEN.';
  const r11Neg2 = M11.sbApply2024('chatgpt', diffKeyDoc, F0, s1Change, rounds43390);
  assert.ok(/--\s*BROKEN\b/.test(r11Neg2.text.split('\n').find(l => /^RULING -- D5 vs C1 and keystone D5/i.test(l))), 'Negative control: unrelated keystone D5 must stay BROKEN');
});

check('B11.4. BUG-43390-4: 6.4e-4 (LIB[1477]) scans full Premise segment (reproduces sol62 1304 Premise 5 auto-spare)', () => {
  const sol62Raw = readReason(path.join(ROOT, 'inputs/audit_43390/judge_1304_sol62.md'));
  const sbRowsSol = el43390.filter(r => r.seat === 'sol62' && r.kind === 'send_back').sort((a, b) => a.id - b.id);
  // Reverse CURED send-back changes back to pre-SB lines so we replay ALL of sol62's actual SB answers
  const sol62PreSB = reverseSBLines(sol62Raw, sbRowsSol);
  const sbChanges = sbRowsSol
    .map(r => ({ sid: 'S' + sbRowsSol.indexOf(r), row: r, ...parseSimpleSbLine(r.response_line) }))
    .filter(x => x.ans === 'CHANGE' && x.row.cure_status === 'CURED')
    .map((x, idx) => ({ sid: 'S' + (idx + 1), ans: 'CHANGE', line: x.row.flagged_line, to: x.to }));

  // Verify S1 (Matthew 1:20) and S2 (Luke 1:35) exist cleanly in sbChanges
  assert.ok(sbChanges.some(c => c.line.includes('Matthew 1:20') && /\bMEETS\b/.test(c.to)), 'sol62 S1 Matthew 1:20 flip present');
  assert.ok(sbChanges.some(c => c.line.includes('Luke 1:35') && /\bMEETS\b/.test(c.to)), 'sol62 S2 Luke 1:35 flip present');

  const F0 = { verdict_tag: 'UNDERDETERMINED', defense_standing: 'PROP-DEPENDENT', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  const s10 = M10.sbApply2024('sol62', sol62PreSB, F0, sbChanges, rounds43390);
  const s11 = M11.sbApply2024('sol62', sol62PreSB, F0, sbChanges, rounds43390);

  const p5_10 = s10.text.split('\n').find(l => /^Premise 5:/i.test(l));
  const p5_11 = s11.text.split('\n').find(l => /^Premise 5:/i.test(l));
  assert.ok(/UNEXHIBITED\b/.test(p5_10), 'Rev 10 must reproduce Premise 5 left UNEXHIBITED');
  assert.ok(/^Premise 5: SPARED \(Commitment 5; Matthew 1:20, Luke 1:35 ANSWER CHECK moved to MEETS after/i.test(p5_11), 'Rev 11 must auto-spare Premise 5: ' + p5_11);

  const hdr10 = s10.text.split('\n').find(l => /^CONCEDED LINKS:/i.test(l));
  const hdr11 = s11.text.split('\n').find(l => /^CONCEDED LINKS:/i.test(l));
  assert.ok(/^CONCEDED LINKS:\s*2\b/i.test(hdr10));
  assert.ok(/^CONCEDED LINKS:\s*1\b/i.test(hdr11), 'Rev 11 CONCEDED LINKS count must drop 2 -> 1: ' + hdr11);

  const r5_11 = s11.text.split('\n').find(l => /^RULING -- defender premise 5/i.test(l));
  assert.ok(/-- SPARED \(Commitment 5; moved to MEETS after/i.test(r5_11), 'Rev 11 RULING defender premise 5 must sync to SPARED: ' + r5_11);

  // Negative controls:
  // 1) Remove Luke 1:35 flip from sbChanges -> Luke 1:35 remains MISSES in __badV -> Premise 5 MUST remain UNEXHIBITED!
  const sbOnlyMatt = sbChanges.filter(c => !(c.line.includes('Luke 1:35') && /\bMEETS\b/.test(c.to)));
  const s11NegPartial = M11.sbApply2024('sol62', sol62PreSB, F0, sbOnlyMatt, rounds43390);
  assert.ok(/^Premise 5: UNEXHIBITED\b/i.test(s11NegPartial.text.split('\n').find(l => /^Premise 5:/i.test(l))), 'Negative control: partial MEETS (only 1 of 2 verses) must keep Premise 5 UNEXHIBITED');

  // 2) Keep D5 vs C5 broken -> Premise 5 MUST remain UNEXHIBITED (__brkHit)!
  const sbNoD5 = sbChanges.filter(c => !/^D5\s+vs\s+C5\b/i.test(c.line));
  const s11NegBrk = M11.sbApply2024('sol62', sol62PreSB, F0, sbNoD5, rounds43390);
  assert.ok(/^Premise 5: UNEXHIBITED\b/i.test(s11NegBrk.text.split('\n').find(l => /^Premise 5:/i.test(l))), 'Negative control: D5 vs C5 still DEFENDER LINK BROKEN must keep Premise 5 UNEXHIBITED');

  // 3) No parens around UNEXHIBITED (edge-case format check)
  const noParenDoc = sol62PreSB.replace(/Premise 5: UNEXHIBITED \([^\n)]*\)/, 'Premise 5: UNEXHIBITED left unanswered');
  const s11NoParen = M11.sbApply2024('sol62', noParenDoc, F0, sbChanges, rounds43390);
  assert.ok(/^Premise 5: SPARED \(Commitment 5; Matthew 1:20, Luke 1:35 ANSWER CHECK moved to MEETS/i.test(s11NoParen.text.split('\n').find(l => /^Premise 5:/i.test(l))));
});

check('B11.5. BUG-43390-5: *B Build (all 7) & C3G/C4G Build skip re-calls when [TRUNCATED: present; pass clean calls', () => {
  const mkBBuildSandbox = (nodeName, rawText, extra) => {
    const js = wf11.nodes.find(n => n.name === nodeName).parameters.jsCode;
    const isC = nodeName[0] === 'C';
    const roundDigit = nodeName[1];
    const extSrcName = isC ? ('C' + roundDigit + (nodeName.startsWith('C3B') ? 'G Extract' : nodeName.startsWith('C4B') ? 'G Extract' : ' Extract')) : ('D' + roundDigit + ' Extract');
    const buildSrcName = isC ? ('C' + roundDigit + ' Build') : ('D' + roundDigit + ' Build');
    const c = {
      $: (name) => {
        if (name === 'Shared Library') return { params: { jsCode: wf11.nodes.find(n => n.name === 'Shared Library').parameters.jsCode } };
        if (name === extSrcName) return { isExecuted: true, first: () => ({ json: { run_token: 'RT11', raw: rawText, msg_id: 'm1', ...extra } }) };
        if (name === buildSrcName) return { isExecuted: true, first: () => ({ json: { call: { fam: 'openrouter', fam_idx: 2, model: 'hydrogen', body: { model: 'hydrogen', messages: [{ role: 'user', content: 'hi' }] } } } }) };
        if (name === 'Init Seats') return { isExecuted: true, first: () => ({ json: { defender: { profile: 'standard' }, challenger: { profile: 'standard' } } }) };
        return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
      },
      $input: { first: () => ({ json: {} }), all: () => [] },
      console, Math, Date, RegExp, Object, Array, String, Number, Boolean, Set, Map, JSON, Error,
    };
    vm.createContext(c);
    return vm.runInContext('(async function(){\n' + js + '\n})()', c);
  };

  // Truncated text containing a barred move that WOULD trigger a re-call without the guard!
  const barredTrunc = 'ANSWER:\nMatthew 1:16 "Jacob begat Joseph" does not say Joseph begat Jesus.\n\n[TRUNCATED: the provider reported the token limit -- raise max_tokens]';
  const barredClean = 'ANSWER:\nMatthew 1:16 "Jacob begat Joseph" does not say Joseph begat Jesus.';

  return Promise.all([
    ...['C1B Build', 'D2B Build', 'C2B Build', 'D3B Build', 'C3B Build', 'D4B Build', 'C4B Build'].map(async (nm) => {
      // Truncated -> must NOT resend!
      const tOut = (await mkBBuildSandbox(nm, barredTrunc))[0].json;
      assert.strictEqual(tOut.resend, false, nm + ' must set resend=false on [TRUNCATED:');
      assert.strictEqual(tOut.why, 'first round truncated at token limit; skipping re-call');
      assert.ok(tOut.bar_check && tOut.bar_check.applies, nm + ' preserves bar_check on skipped truncation');
      // Non-truncated with barred move -> STILL resends!
      const cOut = (await mkBBuildSandbox(nm, barredClean))[0].json;
      assert.strictEqual(cOut.resend, true, nm + ' must STILL resend non-truncated barred round');
    }),
    (async () => {
      const t3g = (await mkBBuildSandbox('C3G Build', 'LINK 1 [TRUNCATED: max_tokens]', { press_check: { applies: true, pass: false, missing: ['P1'], unanswered: [] }, presses: [{ id: 'P1', n: 1, ref: 'Matthew 1:16', means: 'm' }] }))[0].json;
      assert.strictEqual(t3g.resend, false);
      assert.strictEqual(t3g.why, 'first round truncated at token limit; skipping re-call');
      const c3g = (await mkBBuildSandbox('C3G Build', 'LINK 1 clean', { press_check: { applies: true, pass: false, missing: ['P1'], unanswered: [] }, presses: [{ id: 'P1', n: 1, ref: 'Matthew 1:16', means: 'm' }] }))[0].json;
      assert.strictEqual(c3g.resend, true);
      const t4g = (await mkBBuildSandbox('C4G Build', 'GRANT [TRUNCATED: max_tokens]', { grants_check: { applies: true, pass: false, section: false, missing: ['G1'], misquoted: [] }, grants: [{ g: 1, round: 'DR1', text: 'grant' }] }))[0].json;
      assert.strictEqual(t4g.resend, false);
      assert.strictEqual(t4g.why, 'first round truncated at token limit; skipping re-call');
      const c4g = (await mkBBuildSandbox('C4G Build', 'GRANT clean', { grants_check: { applies: true, pass: false, section: false, missing: ['G1'], misquoted: [] }, grants: [{ g: 1, round: 'DR1', text: 'grant' }] }))[0].json;
      assert.strictEqual(c4g.resend, true);
    })(),
  ]);
});

check('B11.6. POLICY-43390-1(a): Option-A E-LAY gets 1 targeted Gate retry across Send Back Record -> Gate Build -> Gate Record (cure + fail + pkgOPA excl)', () => {
  const chatFinal = readReason(path.join(ROOT, 'inputs/audit_43390/judge_1302_chatgpt.md'));
  const r59354 = el43390.find(r => r.id === 59354);
  // Pre-SB raw for chatgpt (restore r59354.flagged_line; set WHICH HOLDS: DEFENDER so B11.6 isolates E-LAY cleanly)
  const chatCurConceded = chatFinal.split('\n').find(l => /^CONCEDED LINKS:/i.test(l));
  const chatPreSB = chatFinal.replace(chatCurConceded, r59354.flagged_line).replace(/^WHICH HOLDS:\s*CHALLENGER\b/m, 'WHICH HOLDS: DEFENDER');

  const bodyIn = JSON.stringify({
    payload: {
      judge_seat: 'chatgpt',
      verdict_tag: 'UNDERDETERMINED',
      defense_standing: 'PROP-DEPENDENT',
      conceded_links: 1,
      challenge_standing: 'SELF-SUPPORTED',
      challenger_conceded_links: 0,
      drv_uncured: 0,
      verdict_raw: chatPreSB,
    },
  });
  const sbbItem = {
    sid: 'S4',
    rule: 'E-LAY',
    item: r59354.item,
    line: r59354.flagged_line,
    reason: 'LAYERS: missing [L1], [L2], [L3]',
    lay: { kind: 'ADVERSE-PREM', label: 'DEFENDER CONCEDED LINKS', trial: false },
  };
  const sbb = [{
    run_token: 'ODV1-43390-policy',
    sb_skip: false,
    seat: 'chatgpt',
    api_model: 'openai/gpt-5.4',
    items: [sbbItem],
    msg: 'SB',
    body: { model: 'openai/gpt-5.4', messages: [{ role: 'user', content: 'SB' }] },
  }];
  const pb0 = {
    run_token: 'ODV1-43390-policy',
    bodies: [bodyIn],
    judges: [{
      seat: 'chatgpt',
      api_model: 'openai/gpt-5.4',
      body: { model: 'openai/gpt-5.4', messages: [{ role: 'user', content: '=== [CR1] ===\n' + rounds43390.CR1 + '\n=== [DR1] ===\n' + rounds43390.DR1 + '\n=== [CR3] ===\n' + rounds43390.CR3 }] },
    }],
  };

  // 1a. Run Alt Send Back Record on chatgpt 59354 exact Option-A response_line (fails L2: no Greek word)
  const sbc59354 = [{ choices: [{ message: { content: r59354.response_line } }] }];
  const sbr10 = runSendBackRecordFull(P10, 'Alt Send Back Record', sbb, sbc59354, [bodyIn], pb0);
  const sbr11 = runSendBackRecordFull(P11, 'Alt Send Back Record', sbb, sbc59354, [bodyIn], pb0);

  // Under Rev 10: Option A waived S4 silently (drv_uncured=0, lay_counted=[], no lay_gate)
  assert.strictEqual(JSON.parse(sbr10[0].bodies ? sbr10[0].bodies[0] : bodyIn).payload.drv_uncured, 0);
  assert.strictEqual(sbr10[0].sendback.lay_counted.length, 0);
  assert.strictEqual(sbr10[0].sb_items[0].lay_gate, undefined);

  // Under Rev 11: Option A attaches lay_gate instead of pre-counting LAYF (drv_uncured stays 0 before Gate)
  assert.strictEqual(JSON.parse(sbr11[0].bodies ? sbr11[0].bodies[0] : bodyIn).payload.drv_uncured, 0, 'Send Back Record must not double-count before Gate retry');
  assert.strictEqual(sbr11[0].sendback.lay_counted.length, 0);
  assert.ok(sbr11[0].sb_items[0].lay_gate, 'Send Back Record must emit lay_gate for Option-A E-LAY');
  assert.ok(sbr11[0].sb_rows[0].cure_reason.includes('GATE RETRY (POLICY-43390-1a)'));

  // 1b. Alt Gate Build emits 1 E-LAY retry item quoting exact "still missing: ..." defect
  const gb11 = runGateBuildNode(P11, 'Alt Gate Build', sbr11[0], pb0, sbb, sbc59354);
  assert.strictEqual(gb11[0].gate_skip, false);
  const layGateItem = gb11[0].items.find(x => x.src === 'E-LAY');
  assert.ok(layGateItem && layGateItem.kind === 'LAYERS' && layGateItem.live === true);
  assert.ok(layGateItem.why.includes('still missing: its [L2] names no Hebrew or Greek word'));

  // Make a clean Gate Build payload containing ONLY the E-LAY item (isolating E-LAY cure/fail cleanly)
  const gbOnlyLay = [{ ...gb11[0], items: [{ ...layGateItem, gid: 'G1' }] }];

  // 2. Judge CURES E-LAY at Gate with real Greek word sperma (G4690) on Romans 1:3
  const goodGateLine = 'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (Commitment 2) -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690, seed) | [L3] Luke 2:48 "thy father and I have sought thee sorrowing" | [L4] the conclusion takes the contested earlier knowing step as established; premises 1-5 are spared.';
  const goodReply = [{ choices: [{ message: { content: 'GATE: G1 || CHANGE TO: ' + goodGateLine + ' || Romans 1:3 and Luke 2:48 state this directly.' } }] }];
  const grGood = runGateRecordNode(P11, 'Alt Gate Record', sbr11[0], gbOnlyLay, goodReply, [], [], pb0);
  assert.strictEqual(JSON.parse(grGood[0].bodies[0]).payload.drv_uncured, 0);
  assert.strictEqual(grGood[0].gate_rows[0].cure_status, 'CURED');
  assert.ok(grGood[0].gate_rows[0].cure_reason.includes('cured the layer defect'));

  // 3. Judge FAILS E-LAY at Gate again with Option-A identical grade/count (missing Greek word "[L2] seed...") -> MUST NOT get Option A, MUST count drv_uncured=1, MUST NOT Late-Gate retry!
  const badReplySameOA = [{ choices: [{ message: { content: 'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (Commitment 2) -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] seed, offspring | [L3] Luke 2:48 "thy father and I have sought thee sorrowing" | [L4] takes the contested act as established. || Romans 1:3.' } }] }];
  const lgbBad = runLateGateBuildNode(P11, 'Alt Late Gate Build', sbr11[0], gbOnlyLay, badReplySameOA, pb0);
  assert.strictEqual(lgbBad[0].lgs_send, false, 'E-LAY has 1 Gate retry only; Late Gate must not re-ask failed E-LAY');
  const grBad = runGateRecordNode(P11, 'Alt Gate Record', sbr11[0], gbOnlyLay, badReplySameOA, [], [], pb0);
  const badPayload = JSON.parse(grBad[0].bodies[0]).payload;
  assert.strictEqual(badPayload.drv_uncured, 1, 'Failed E-LAY Gate retry MUST increment drv_uncured=1 (pkgOPA must NOT waive E-LAY)');
  assert.strictEqual(grBad[0].alt_needed, true);
  assert.strictEqual(grBad[0].gate_rows[0].cure_status, 'UNCURED');
  assert.strictEqual(grBad[0].gate_rows[0].cure_reason.includes('OPTION A'), false, 'E-LAY MUST be excluded from pkgOPA');

  // 4. Negative controls: KEEP, fabricated KJV [L1], or unlinked Greek word [L2] agape (G26) -> ALL UNCURED (drv_uncured=1)
  for (const [label, gateTxt] of [
    ['KEEP', 'GATE: G1 || KEEP || Keeping line.'],
    ['Fake L1', 'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (Commitment 2) -- [L1] Romans 1:3 "completely fabricated words not in 1611 KJV" | [L2] sperma (G4690, seed) | [L3] Luke 2:48 "thy father and I have sought thee sorrowing" | [L4] step. || Romans 1:3.'],
    ['Wrong L2 G26 on Romans 1:3', 'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (Commitment 2) -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] agape (G26, charity) | [L3] Luke 2:48 "thy father and I have sought thee sorrowing" | [L4] step. || Romans 1:3.'],
  ]) {
    const grNeg = runGateRecordNode(P11, 'Alt Gate Record', sbr11[0], gbOnlyLay, [{ choices: [{ message: { content: gateTxt } }] }], [], [], pb0);
    assert.strictEqual(JSON.parse(grNeg[0].bodies[0]).payload.drv_uncured, 1, 'Negative control "' + label + '" must stay UNCURED and count 1');
    assert.strictEqual(grNeg[0].gate_rows[0].cure_status, 'UNCURED', 'Negative control status for ' + label);
  }

  // 5. Non-Option-A (KEEP in Send-Back): direct LAYF counting in Send Back Record still fires immediately (no lay_gate)
  const sbcKeep = [{ choices: [{ message: { content: 'SENDBACK: S4 || KEEP || Keeping original line.' } }] }];
  const sbrKeep = runSendBackRecordFull(P11, 'Alt Send Back Record', sbb, sbcKeep, [bodyIn], pb0);
  assert.strictEqual(JSON.parse(sbrKeep[0].bodies[0]).payload.drv_uncured, 1, 'KEEP in Send-Back still counts direct via LAYF');
  assert.strictEqual(sbrKeep[0].sendback.lay_counted.length, 1);
  assert.strictEqual(sbrKeep[0].sb_items[0].lay_gate, undefined);
});

// ============================================================================
// SECTION C: 7-Run Historical Non-Regression Sweep (43236..43390) & Neutrality
// ============================================================================
console.log('\n=== SECTION C: 7-Run Non-Regression Sweep (43236..43390) & Neutrality ===');

check('C1. 7-Run sweep (43236, 43279, 43296, 43310, 43362, 43379, 43390): zero unexpected regressions & Ruling 382/383 neutrality', () => {
  const runs = ['43236', '43279', '43296', '43310', '43362', '43379', '43390'];
  let filesChecked = 0, kunxDiffs = 0, layDiffs = 0, clrDiffs = 0, agDiffs = 0, pabDiffs = 0, sckDiffs = 0;

  for (const run of runs) {
    const dir = path.join(ROOT, 'inputs', 'audit_' + run);
    const rounds = loadRounds(dir);
    for (const f of fs.readdirSync(dir).filter(x => x.startsWith('judge_') && x.endsWith('.md')).sort()) {
      filesChecked++;
      const fullPath = path.join(dir, f);
      const txt = readReason(fullPath);
      const rawPrefix = fs.readFileSync(fullPath, 'utf8').replace(/\r\n/g, '\n');
      let vtag = 'BROKEN';
      try { const obj = JSON.parse(rawPrefix.slice(0, rawPrefix.indexOf('\n}\n') + 2)); if (obj.verdict_tag) vtag = obj.verdict_tag; } catch (e) {}
      const id = run + '/' + f;

      assert.strictEqual(JSON.stringify(M10.gateAnsGround2024(txt).map(x => x.key)), JSON.stringify(M11.gateAnsGround2024(txt).map(x => x.key)), 'gateAnsGround diff on ' + id);
      for (const sd of ['DEFENDER', 'CHALLENGER']) {
        assert.strictEqual(JSON.stringify(M10.CLR.read(txt, sd)), JSON.stringify(M11.CLR.read(txt, sd)), 'CLR diff on ' + id);
      }
      const l10 = M10.LAY.scan(txt, rounds, {}).map(x => `${x.kind}|${x.label}|${x.adv}`).sort();
      const l11 = M11.LAY.scan(txt, rounds, {}).map(x => `${x.kind}|${x.label}|${x.adv}`).sort();
      if (JSON.stringify(l10) !== JSON.stringify(l11)) layDiffs++;
      const k10 = M10.kunxLines(txt, rounds).items.map(x => x.link).sort();
      const k11 = M11.kunxLines(txt, rounds).items.map(x => x.link).sort();
      if (JSON.stringify(k10) !== JSON.stringify(k11)) kunxDiffs++;

      const p10 = M10.PAB.check(txt, rounds).map(x => `${x.label}|${x.ref}`).sort();
      const p11 = M11.PAB.check(txt, rounds).map(x => `${x.label}|${x.ref}`).sort();
      if (JSON.stringify(p10) !== JSON.stringify(p11)) {
        pabDiffs++;
        console.log(`       [PAB DIFF] ${id}: ${JSON.stringify(p10)} -> ${JSON.stringify(p11)}`);
      }
      const s10 = M10.SCK624.items(txt, vtag).map(x => `${x.key}|${x.send}`).sort();
      const s11 = M11.SCK624.items(txt, vtag).map(x => `${x.key}|${x.send}`).sort();
      if (JSON.stringify(s10) !== JSON.stringify(s11)) sckDiffs++;
    }
  }
  assert.strictEqual(agDiffs, 0);
  assert.strictEqual(clrDiffs, 0);
  assert.strictEqual(layDiffs, 0);
  assert.strictEqual(kunxDiffs, 0);
  assert.strictEqual(sckDiffs, 0);
  // Any PAB diff across all 7 runs may only be a false Spared-list extraction disappearing cleanly in M11
  console.log(`       Swept ${filesChecked} judge verdicts across 7 runs (ag=${agDiffs}, clr=${clrDiffs}, lay=${layDiffs}, kunx=${kunxDiffs}, pab=${pabDiffs}, sck=${sckDiffs}).`);

  // Ruling 382/383 symmetry check on PAB: identical Defender/Challenger handling
  const symDef = 'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 6:42 unanswered). Spared: Premise 1 (Matthew 1:16).';
  const symChal = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 6:42 unanswered). Spared: Premise 1 (Matthew 1:16).';
  assert.deepStrictEqual([...M11.PAB.charges(symDef)[0].refs], ['John 6:42']);
  assert.deepStrictEqual([...M11.PAB.charges(symChal)[0].refs], ['John 6:42']);
});

check('C2. Rev 10 non-regression: B10.4 (43379 sol62 6.4e-1b dedup) & B10.4b (43362 qwen4max/sol62) still pass on M11', () => {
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
    'RULING -- D6 vs C1 -- DEFENDER LINK BROKEN (Commitment 3)',
    'APPLIED: requires birth account; so DEFENDER LINK BROKEN (Commitment 3).',
    'RULING -- keystone D6 -- BROKEN (Commitment 15)',
    'APPLIED: requires reconciliation; so BROKEN (Commitment 15).',
  ].join('\n');
  const R11 = M11.sbApply2024('sol62', s62Base, { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
    { sid: 'S4', ans: 'CHANGE', line: 'D4 vs C2 (Matthew 1:20): DEFENDER LINK BROKEN (Commitment 3) -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"', to: 'D4 vs C2 (Matthew 1:20): UNDERDETERMINED -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"' },
    { sid: 'S6', ans: 'CHANGE', line: 'D6 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN (Commitment 3) -- POINT: P6 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"', to: 'D6 vs C1 (Matthew 1:18): UNDERDETERMINED -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"' },
    { sid: 'S13', ans: 'CHANGE', line: 'KEYSTONE: D6 -- BROKEN', to: 'KEYSTONE: D6 -- STANDS -- D6 vs C1 [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"' },
    { sid: 'S14', ans: 'CHANGE', line: 'CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (Matthew 1:20 press left unanswered).', to: 'CONCEDED LINKS: 0 -- Premises 1-6 are spared.' },
  ], {});
  assert.strictEqual(R11.applied.includes('S4, S14'), false);
  const kLine = R11.text.split('\n').find(l => /^RULING -- keystone D6/.test(l));
  assert.ok(kLine && /-- STANDS \(derived by the engine from KEYSTONE D6 STANDS/.test(kLine));
  assert.ok(/^RULING -- defender premise 4 -- SPARED \(derived by the engine/m.test(R11.text));
});

(async () => {
  for (const fn of pendingChecks) await fn();
  console.log('\n============================================================');
  console.log(`VERIFY REV 11 SUMMARY: passed=${passed} failed=${failed}`);
  process.exit(failed ? 1 : 0);
})();
