#!/usr/bin/env node
'use strict';
// verify_rev12.js -- Verification & Multi-Run Offline Replay Suite for REV12-43407
// Sections:
//   A: Structural integrity, unpack_lib V1..V5 (Main + Child), verify_manual_pointers.py,
//      hygiene, standalone repack_lib/diff_package parity, exact 3-node diff scope,
//      zero IF/connection/reasoning/Child/DG changes, 100% Rev 11 revert proof
//   B: Node VM unit + positive/negative controls + 4-run E-PRESS (133 presses + 9 code kills)
//      and 4-run E-ASSUME (65 rows across 43362/43379/43390/43407) replay for Fixes 12.1..12.5
//   C: 9-run verdict non-regression sweep (43236..43407) + Rulings 382/383 symmetry
// ZERO live edits, ZERO DB writes.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev11_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev12_candidate.json');
const PATCH_FILE = path.join(__dirname, 'patch_rev12.json');
const REVERT_FILE = path.join(__dirname, 'revert_rev12.json');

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
const rawPatch = fs.readFileSync(PATCH_FILE, 'utf8');
const rawRevert = fs.readFileSync(REVERT_FILE, 'utf8');

const wf11 = JSON.parse(rawBaseMain);
const wf12 = JSON.parse(rawCandMain);
const ch11 = JSON.parse(rawBaseChild);
const rev12 = JSON.parse(rawRevert);

const P11 = C.splitLib(wf11.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const P12 = C.splitLib(wf12.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

// ============================================================================
// SECTION A: Structural, Unpack/Repack, Pointers, Hygiene, Scope & Revert
// ============================================================================
console.log('=== SECTION A: Structural, Unpack/Repack, Pointers, Hygiene, Scope & Revert ===');

check('A1. unpack_lib.js V1..V5 on Main Rev 12 & Child Rev 7 (--lib Main Rev 12)', () => {
  const outMainDir = path.join(__dirname, 'unpacked_wf_main_rev12_candidate');
  const outChildDir = path.join(__dirname, 'unpacked_wf_child_rev12_check');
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

  const uChild = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools', 'unpack_lib.js'), BASE_CHILD, outChildDir, '--lib', CAND_MAIN], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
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

check('A3. Hygiene: zero raw UTF-8 em dashes (\\u2014) and zero CR (\\r) in Rev 12 artifacts', () => {
  for (const [label, txt] of [
    ['wf_main_rev12_candidate.json', rawCandMain],
    ['patch_rev12.json', rawPatch],
    ['revert_rev12.json', rawRevert],
  ]) {
    assert.strictEqual(txt.includes('\r'), false, label + ' contains CR');
    assert.strictEqual(txt.includes('\u2014'), false, label + ' contains raw UTF-8 em dash');
  }
});

check('A4. Standalone repack_lib.js + diff_package.js parity + zero Child change', () => {
  const tmpMain = path.join(ROOT, 'scratch', 'rev12_standalone_main.json');
  const tmpChild = path.join(ROOT, 'scratch', 'rev12_standalone_child.json');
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
  assert.strictEqual(sMain.nodes.length, wf12.nodes.length);
  for (let i = 0; i < wf12.nodes.length; i++) {
    assert.strictEqual(JSON.stringify(sMain.nodes[i]), JSON.stringify(wf12.nodes[i]), 'Mismatch at node ' + i + ' (' + wf12.nodes[i].name + ')');
  }
  const diffMd = path.join(ROOT, 'scratch', 'DIFF_rev12.md');
  execFileSync('node', [
    path.join(ROOT, 'tools', 'diff_package.js'),
    '--patch', PATCH_FILE,
    '--report', tmpMain.replace(/\.json$/, '.report.json'),
    '--revert', REVERT_FILE,
    '--out', diffMd,
    '--title', 'REV12-43407 Diff',
  ], { encoding: 'utf8' });
  assert.strictEqual(fs.existsSync(diffMd), true);
});

check('A5. Exact 3-node diff scope, zero IF/connection/reasoning/DG changes & 100% Rev 11 revert proof', () => {
  assert.strictEqual(wf12.nodes.length, 431);
  assert.strictEqual(wf11.nodes.length, 431);
  assert.strictEqual(JSON.stringify(wf12.connections), JSON.stringify(wf11.connections), 'Connections changed!');

  const expectedNodes = ['Assume Check Build', 'Assume Check Record', 'Shared Library'];
  const changed = [];
  for (let i = 0; i < wf11.nodes.length; i++) {
    const a = wf11.nodes[i], b = wf12.nodes[i];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      changed.push(a.name);
      assert.strictEqual(a.type, 'n8n-nodes-base.code', 'Non-Code node changed: ' + a.name);
      const { jsCode: _ja, ...restA } = a.parameters || {};
      const { jsCode: _jb, ...restB } = b.parameters || {};
      assert.deepStrictEqual(restA, restB, 'Non-jsCode parameters changed on ' + a.name);
    }
  }
  assert.deepStrictEqual(changed.sort(), expectedNodes);

  const libDiffs = [];
  for (let i = 0; i < P11.lines.length; i++) {
    if (P11.lines[i] !== P12.lines[i]) libDiffs.push(i);
  }
  assert.deepStrictEqual(libDiffs, [1458, 1468, 1477, 3877]);
  assert.strictEqual(P12.lines.length, P11.lines.length);

  for (const nm of changed) {
    const oldCode = wf11.nodes.find(n => n.name === nm).parameters.jsCode;
    const newCode = wf12.nodes.find(n => n.name === nm).parameters.jsCode;
    for (const kw of ['reasoning', 'reasoning_effort', 'thinkingConfig', 'thinking_budget', 'compaction_read', 'drift_guards']) {
      assert.strictEqual(newCode.split(kw).length, oldCode.split(kw).length, nm + ' altered ' + kw);
    }
  }

  // Exact Revert proof
  assert.strictEqual(rev12.main.nodes.length, 3);
  assert.strictEqual(rev12.child.nodes.length, 0);
  const restored = JSON.parse(rawCandMain);
  for (const r of rev12.main.nodes) {
    const n = restored.nodes.find(x => x.name === r.node);
    assert.ok(n, 'Missing reverted node ' + r.node);
    assert.strictEqual(sha256(Buffer.from(n.parameters.jsCode, 'utf8')), r.cand_sha256);
    n.parameters.jsCode = r.base_jsCode;
  }
  assert.strictEqual(JSON.stringify(restored), JSON.stringify(wf11), 'Restored workflow differs from Rev 11');

  console.log('       File hashes (MD5 / SHA-256):');
  for (const f of [PATCH_FILE, CAND_MAIN, REVERT_FILE]) {
    const b = fs.readFileSync(f);
    console.log(`       - ${path.basename(f)}: bytes=${b.length} md5=${md5(b)} sha256=${sha256(b)}`);
  }
});

// ============================================================================
// VM Helpers
// ============================================================================
function compileNode(wf, name, dollarMap, inputFirst) {
  const code = wf.nodes.find(n => n.name === name).parameters.jsCode;
  const box = {
    console, RegExp, Math, Set, Map, Array, Object, String, Number, JSON, Error, Date, parseInt, parseFloat, isNaN, isFinite,
    $: k => {
      if (k in dollarMap) return dollarMap[k];
      return { isExecuted: false, all: () => [], first: () => ({ json: {} }) };
    },
    $input: { first: () => ({ json: inputFirst }), all: () => [{ json: inputFirst }] },
  };
  return vm.runInNewContext('(function(){ ' + code + '\n })()', box);
}

function compileStub(wf, parts, key, dollarMap, inputAll) {
  const raw = C.rebuild(parts.lines, parts.map[key]);
  const box = {
    console, RegExp, Math, Set, Map, Array, Object, String, Number, JSON, Error, Date, parseInt, parseFloat, isNaN, isFinite,
    $: k => (k in dollarMap ? dollarMap[k] : { isExecuted: false, all: () => [], first: () => ({ json: {} }) }),
    $input: { first: () => (inputAll && inputAll[0]) || { json: {} }, all: () => inputAll || [] },
  };
  return vm.runInNewContext('(function(){ ' + raw + '\n })()', box);
}

function compileLibMod(parts) {
  const mkBox = () => vm.createContext({
    console, RegExp, Math, Set, Map, Array, Object, String, Number, Boolean, JSON, Error, Date, parseInt, parseFloat, isNaN, isFinite,
    $: () => ({ isExecuted: false, all: () => [], first: () => ({ json: {} }) }),
    $input: { first: () => ({ json: {} }), all: () => [] },
  });

  const gbLS = C.rebuild(parts.lines, parts.map['Gate Build']).split('\n');
  const gbAt = gbLS.findIndex(l => l.startsWith('const PASS=$('));
  if (gbAt < 0) throw new Error('Gate Build marker not found');
  const gFn = vm.runInContext('(function(){\n' + gbLS.slice(0, gbAt).join('\n') + '\nreturn {gateAnsGround2024,kunxLines};\n' + gbLS.slice(gbAt).join('\n') + '\n})()', mkBox());

  const grLS = C.rebuild(parts.lines, parts.map['Gate Record']).split('\n');
  const grAt = grLS.findIndex((l, i) => i > 1200 && /^(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*\$\(/.test(l));
  if (grAt < 0) throw new Error('Gate Record marker not found');
  const cFn = vm.runInContext('(function(){\n' + grLS.slice(0, grAt).join('\n') + '\nreturn {sbApply2024,SCK624,LAY};\n' + grLS.slice(grAt).join('\n') + '\n})()', mkBox());

  const sbrLS = C.rebuild(parts.lines, parts.map['Send Back Record']).split('\n');
  const sbrAt = sbrLS.findIndex(l => l.startsWith('const PASS=$('));
  if (sbrAt < 0) throw new Error('Send Back Record marker not found');
  const pabFn = vm.runInContext('(function(){\n' + sbrLS.slice(0, sbrAt).join('\n') + '\n' + (parts.lines[3498] || '') + '\nreturn {PAB};\n})()', mkBox());

  const clrSrc = '(function(){\n' + parts.lines.slice(2003, 2027).join('\n') + '\n' + parts.lines[69] + '\n' + parts.lines.slice(2027, 2031).join('\n') + '\nreturn CLR;\n})()';
  const CLR = vm.runInContext(clrSrc, mkBox());

  return { ...gFn, ...cFn, ...pabFn, CLR };
}

const M11 = compileLibMod(P11);
const M12 = compileLibMod(P12);

function loadRounds(dir) {
  const out = { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' };
  const rDir = path.join(dir, 'rounds');
  if (fs.existsSync(rDir)) {
    for (const k of Object.keys(out)) {
      const p = path.join(rDir, k + '.md');
      if (fs.existsSync(p)) out[k] = fs.readFileSync(p, 'utf8');
    }
  } else {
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
  }
  return { ...out, cr1: out.CR1, cr2: out.CR2, cr3: out.CR3, cr4: out.CR4, gr1: out.DR1, gr2: out.DR2, dr3: out.DR3, dr4: out.DR4 };
}

function loadJudgments(dir) {
  const jSub = path.join(dir, 'judgments.json');
  if (fs.existsSync(jSub)) {
    return JSON.parse(fs.readFileSync(jSub, 'utf8')).map(j => ({
      seat: j.judge_seat,
      raw: j.verdict_raw,
      verdict_tag: j.verdict_tag,
    }));
  }
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'judgments_meta.json'), 'utf8'));
  const files = fs.readdirSync(dir).filter(f => f.startsWith('judge_') && !f.startsWith('judge_removed_') && f.endsWith('.md')).sort();
  return files.map(f => {
    const id = +(f.match(/^judge_(\d+)_/) || [])[1];
    const m = meta.find(x => +x.id === id) || {};
    const txt = fs.readFileSync(path.join(dir, f), 'utf8');
    const firstBrace = txt.indexOf('{');
    let raw = txt;
    if (firstBrace >= 0) {
      try {
        const endMeta = txt.indexOf('\n}\n', firstBrace);
        if (endMeta >= 0) {
          const obj = JSON.parse(txt.slice(firstBrace, endMeta + 2));
          if (obj && obj.reasoning) {
            const after = txt.slice(endMeta + 2);
            raw = JSON.stringify({ ...obj }) + (after.trim() ? '\n' + after.trim() : '');
          }
        }
      } catch (e) {}
    }
    return { seat: m.judge_seat || f.replace(/^judge_\d+_|\.md$/g, ''), raw, verdict_tag: m.verdict_tag || 'BROKEN' };
  });
}

function readVerdictText(filePath) {
  const t = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  if (t.trimStart().startsWith('{') && t.includes('\n}\n')) {
    const after = t.slice(t.indexOf('\n}\n') + 3);
    try {
      const obj = JSON.parse(t.slice(0, t.indexOf('\n}\n') + 2));
      if (obj && typeof obj.reasoning === 'string') return obj.reasoning + '\n' + after;
    } catch (e) {}
  }
  const rm = t.match(/^[ \t]*"reasoning":\s*"([\s\S]*)"\s*$/m);
  if (rm) return JSON.parse('"' + rm[1] + '"') + '\n' + t;
  return t;
}

// ============================================================================
// SECTION B: Fix 12.1..12.5 VM Controls & Historical Replays
// ============================================================================
console.log('\n=== SECTION B: Fix 12.1..12.5 VM Controls & Multi-Run Historical Replays ===');

check('B1. Fix 12.1 (E-PRESS): 9/9 code-quote kills cured, 133/133 presses preserve [L2]/[L3], L2 DB grounding & pos/neg LQ controls', () => {
  const killCases = [
    { run: '43362', ids: [57994, 57999, 58007, 58008, 58009, 58013, 58016] },
    { run: '43379', ids: [58539, 58548] },
  ];

  let curedCount = 0;
  for (const kc of killCases) {
    const dir = path.join(ROOT, 'inputs', 'audit_' + kc.run);
    const R = loadRounds(dir);
    const enf = JSON.parse(fs.readFileSync(path.join(dir, 'enforcer_log.json'), 'utf8'));
    const targets = enf.filter(x => kc.ids.includes(x.id));
    const replyLines = targets.map(t => t.response_line).join('\n');

    const baseDollar = {
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'ODV1-' + kc.run } }) },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: { enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 8000 } } }) },
      'Final Output': { isExecuted: true, first: () => ({ json: R }) },
    };
    const acb11 = compileNode(wf11, 'Assume Check Build', baseDollar, {})[0].json;
    const acb12 = compileNode(wf12, 'Assume Check Build', baseDollar, {})[0].json;

    const recDollar = (acb) => ({
      'Judge Contradiction Record': { isExecuted: true, first: () => ({ json: { bodies: [] } }) },
      'Assume Check Build': { isExecuted: true, first: () => ({ json: acb }) },
    });
    const rec11 = compileNode(wf11, 'Assume Check Record', recDollar(acb11), { choices: [{ message: { content: replyLines }, finish_reason: 'stop' }] })[0].json.acx;
    const rec12 = compileNode(wf12, 'Assume Check Record', recDollar(acb12), { choices: [{ message: { content: replyLines }, finish_reason: 'stop' }] })[0].json.acx;

    for (const r of targets) {
      const m = r.item.match(/^(DEFENDER|CHALLENGER)\s+PREMISE\s+(\d+)\s+(.+)$/);
      const p11 = rec11.presses.find(p => p.side === m[1] && p.n === +m[2] && p.ref === m[3]);
      const p12 = rec12.presses.find(p => p.side === m[1] && p.n === +m[2] && p.ref === m[3]);
      assert.strictEqual(p11.read, 'NOT FOOTED', 'Baseline Rev 11 expected NOT FOOTED for ' + kc.run + '/' + r.id);
      assert.strictEqual(p12.read, 'FOOTED', 'Rev 12 expected FOOTED for ' + kc.run + '/' + r.id + ': ' + p12.why);
      curedCount++;
    }
  }
  assert.strictEqual(curedCount, 9, 'All 9 historical code-quote kills must pass in Rev 12');

  // 133-press symmetry & [L2]/[L3] layer chain retention across all 4 runs
  let totalPresses = 0, withL2L3 = 0;
  for (const run of ['43362', '43379', '43390', '43407']) {
    const R = loadRounds(path.join(ROOT, 'inputs', 'audit_' + run));
    const dollar = {
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'ODV1-' + run } }) },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: { enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 8000 } } }) },
      'Final Output': { isExecuted: true, first: () => ({ json: R }) },
    };
    const b11 = compileNode(wf11, 'Assume Check Build', dollar, {})[0].json;
    const b12 = compileNode(wf12, 'Assume Check Build', dollar, {})[0].json;
    assert.strictEqual(b12.acx_skip, false);
    assert.strictEqual(b12.presses.length, b11.presses.length);
    for (let i = 0; i < b11.presses.length; i++) {
      assert.strictEqual(b12.presses[i].side, b11.presses[i].side);
      assert.strictEqual(b12.presses[i].n, b11.presses[i].n);
      assert.strictEqual(b12.presses[i].ref, b11.presses[i].ref);
      assert.strictEqual(b12.presses[i].words, b11.presses[i].words);
      assert.strictEqual(b12.presses[i].means, b11.presses[i].means);
      assert.ok(b12.presses[i].l2_l3 && !/^PROVEN\b/i.test(b12.presses[i].l2_l3));
      withL2L3++;
    }
    totalPresses += b12.presses.length;
    if (run === '43407') {
      const promptTxt = b12.body.messages[1].content;
      assert.ok(promptTxt.includes('-- FOOTING GIVEN: [L2] G5443 phyle'), '43407 prompt must preserve [L2]/[L3] FOOTING GIVEN on Hebrews 7:14');
      assert.ok(promptTxt.includes('| [L3] Numbers 1:18'), '43407 prompt must carry [L3] Numbers 1:18 inline on Hebrews 7:14');
      assert.ok(promptTxt.includes('-- FOOTING GIVEN: [L2] G3933 parthenos'), 'Symmetric on Defender Matthew 1:23 too');
    }
  }
  assert.strictEqual(totalPresses, 133);
  assert.strictEqual(withL2L3, 133);

  // L2 Words + L2 Lexicon grounding + Fail-Safe + Positive/Negative LQ Record checks
  const R43407 = loadRounds(path.join(ROOT, 'inputs', 'audit_43407'));
  const l2Dollar = {
    'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'ODV1-43407' } }) },
    'Resolve Seats': { isExecuted: true, first: () => ({ json: { enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 8000 } } }) },
    'Final Output': { isExecuted: true, first: () => ({ json: R43407 }) },
    'L2 Words': {
      isExecuted: true,
      all: () => [
        { json: { book: 'Isaiah', chapter: 7, verse: 14, strongs_number: 'H5959', morph: 'HNcfsa' } },
        { json: { book: 'Luke', chapter: 3, verse: 23, strongs_number: 'G3543', morph: 'V-PMP-NSM' } },
        { json: { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G5443', morph: 'N-GSF' } },
        { json: { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G3588', morph: 'T-GSF' } }, // function word filtered out
      ],
    },
    'L2 Lexicon': {
      isExecuted: true,
      all: () => [
        { json: { strongs_number: 'H5959', original_script: 'עלמה', transliteration: 'almah', anchor_gloss: 'a lass (as veiled or private); damsel, maid, virgin' } },
        { json: { strongs_number: 'G3543', original_script: 'νομίζω', transliteration: 'nomizo', anchor_gloss: 'to practice, i.e. to regard, think, suppose' } },
        { json: { strongs_number: 'G5443', original_script: 'φυλή', transliteration: 'phyle', anchor_gloss: 'an offshoot, race or clan; kindred, tribe' } },
        { json: { strongs_number: 'G3588', original_script: 'ὁ', transliteration: 'ho', anchor_gloss: 'the' } },
      ],
    },
  };
  const bLex = compileNode(wf12, 'Assume Check Build', l2Dollar, {})[0].json;
  const userTxt = bLex.body.messages[1].content;
  assert.ok(userTxt.includes('######## [L2] LEXICON ENTRIES FOR PRESSED VERSES'), 'Must include [L2] LEXICON ENTRIES header');
  assert.ok(userTxt.includes('H5959 עלמה almah: a lass (as veiled or private)'), 'Includes H5959');
  assert.ok(userTxt.includes('G3543 νομίζω nomizo: to practice'), 'Includes G3543');
  assert.strictEqual(userTxt.includes('G3588 '), false, 'Function word G3588 excluded unless explicitly cited');

  // Record tests with press_lex: (1) verse + L2 quote -> FOOTED; (2) L2 quote alone -> FOOTED; (3) unverified quote -> NOT FOOTED; (4) no quotes -> NOT FOOTED
  const recPass1 = compileNode(wf12, 'Assume Check Record', {
    'Judge Contradiction Record': { isExecuted: true, first: () => ({ json: { bodies: [] } }) },
    'Assume Check Build': { isExecuted: true, first: () => ({ json: bLex }) },
  }, {
    choices: [{
      finish_reason: 'stop',
      message: {
        content: [
          'PRESS-CHECK: CHALLENGER PREMISE 5 -- Hebrews 7:14 -- FOOTED -- Hebrews 7:14 "For it is evident that our Lord sprang out of Juda"; G5443 "an offshoot race or clan" -- Quoted verse and lexicon support tribe.',
          'PRESS-CHECK: CHALLENGER PREMISE 5 -- Isaiah 7:14 -- FOOTED -- H5959 "a lass as veiled or private" -- Lexicon entry alone verifies almah.',
          'PRESS-CHECK: DEFENDER PREMISE 3 -- Luke 3:23 -- FOOTED -- Luke 3:23 "words never in the text or lexicon" -- Fabricated quote negative control.',
          'PRESS-CHECK: DEFENDER PREMISE 1 -- Matthew 1:16 -- FOOTED -- Supported by surrounding context without any quotation marks.',
          'PRESS-CHECK: CHALLENGER PREMISE 2 -- Matthew 1:25 -- FOOTED -- Matthew 1:25 "stborn son" -- Partial word fragment must stay NOT FOOTED.',
        ].join('\n'),
      },
    }],
  })[0].json.acx.presses;
  assert.strictEqual(recPass1.find(p => p.ref === 'Hebrews 7:14').read, 'FOOTED');
  assert.strictEqual(recPass1.find(p => p.ref === 'Isaiah 7:14').read, 'FOOTED');
  assert.strictEqual(recPass1.find(p => p.ref === 'Luke 3:23').read, 'NOT FOOTED');
  assert.strictEqual(recPass1.find(p => p.ref === 'Matthew 1:16').read, 'NOT FOOTED');
  assert.strictEqual(recPass1.find(p => p.side === 'CHALLENGER' && p.ref === 'Matthew 1:25').read, 'NOT FOOTED');
  assert.ok(bLex.press_lex.some(s => s.includes('H5959') && s.includes('almah')));
});

check('B2. Fix 12.2 (E-ASSUME): 65/65 4-run historical replay + DG-61 NO NAMES guard + Rulings 382/383 symmetry', () => {
  const diag = { total: 0, p16NotStatedEnf: 0, noNamesProtected: 0, singleClauseProtected: 0, scatteredEnf: 0, inferredProtected: 0, statedProtected: 0, r2RecordOnly: 0 };

  for (const run of ['43362', '43379', '43390', '43407']) {
    const dir = path.join(ROOT, 'inputs', 'audit_' + run);
    const R = loadRounds(dir);
    const enf = JSON.parse(fs.readFileSync(path.join(dir, 'enforcer_log.json'), 'utf8'));
    const juds = loadJudgments(dir);
    const firstEAssume = enf.find(x => x.rule === 'E-ASSUME' && x.full_reply);
    const acb12 = compileNode(wf12, 'Assume Check Build', {
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'ODV1-' + run } }) },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: { enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 8000 } } }) },
      'Final Output': { isExecuted: true, first: () => ({ json: R }) },
    }, {})[0].json;

    const bodies = juds.map(j => JSON.stringify({ payload: { judge_seat: j.seat, verdict_raw: j.raw } }));
    const rec12 = compileNode(wf12, 'Assume Check Record', {
      'Judge Contradiction Record': { isExecuted: true, first: () => ({ json: { bodies: [] } }) },
      'Assume Check Build': { isExecuted: true, first: () => ({ json: acb12 }) },
      'Panel Payloads': { isExecuted: true, first: () => ({ json: { bodies } }) },
    }, { choices: [{ message: { content: firstEAssume.full_reply }, finish_reason: 'stop' }] })[0].json;

    const acx = rec12.acx;
    assert.strictEqual(acx.skipped, false);
    for (const f of acx.facts) {
      diag.total++;
      if (f.r2) {
        diag.r2RecordOnly++;
        // r2 items must never enter enforcement items list!
        assert.strictEqual(acx.items.some(it => it.side === f.side && it.n === f.n && it.k === f.k), false, 'r2 leaked into items!');
        continue;
      }
      if (f.deepseek === 'INFERRED ACT') {
        assert.strictEqual(f.both_not_stated, false);
        diag.inferredProtected++;
      } else if (f.deepseek === 'STATED') {
        assert.strictEqual(f.both_not_stated, false);
        diag.statedProtected++;
      } else if (f.deepseek === 'NOT STATED') {
        if (f.code === 'NO NAMES') {
          assert.strictEqual(f.both_not_stated, false, 'DG-61 guard: NO NAMES must stay both=false!');
          diag.noNamesProtected++;
        } else if (f.code === 'POSSIBLY STATED') {
          assert.strictEqual(f.both_not_stated, false);
          diag.singleClauseProtected++;
        } else if (f.code === 'NAMES SCATTERED') {
          assert.strictEqual(f.both_not_stated, true);
          diag.scatteredEnf++;
          diag.p16NotStatedEnf++;
        } else if (f.code === 'NOT STATED') {
          assert.strictEqual(f.both_not_stated, true);
          diag.p16NotStatedEnf++;
        } else {
          assert.fail('Unexpected code verdict: ' + f.code);
        }
      }
    }

    if (run === '43407') {
      const p1f1 = acx.facts.find(f => f.side === 'CHALLENGER' && f.n === 1 && f.k === 1);
      const p1f2 = acx.facts.find(f => f.side === 'CHALLENGER' && f.n === 1 && f.k === 2);
      const p2f1 = acx.facts.find(f => f.side === 'CHALLENGER' && f.n === 2 && f.k === 1);
      assert.strictEqual(p1f1.code, 'NAMES SCATTERED');
      assert.strictEqual(p1f1.both_not_stated, true);
      assert.strictEqual(p1f2.code, 'NAMES SCATTERED');
      assert.strictEqual(p1f2.both_not_stated, true);
      assert.strictEqual(p2f1.code, 'NO NAMES');
      assert.strictEqual(p2f1.both_not_stated, false, '43407 Premise 2 NO NAMES must stay protected');
      // On 43407: qwen4max and sol SPARED Premise 1 (sol62 marked VOID), so 4 send-back items emit (2 facts x 2 SPARED seats)
      assert.strictEqual(acx.items.length, 4, '43407 must emit 4 enforced E-ASSUME items (qwen4max + sol x 2 facts on Premise 1)');
    }
    if (run === '43379') {
      const p2f3 = acx.facts.find(f => f.side === 'CHALLENGER' && f.n === 2 && f.k === 3);
      assert.strictEqual(p2f3.code, 'POSSIBLY STATED', '43379 58508 (Son, God in Luke 1:35 single clause) must remain POSSIBLY STATED');
      assert.strictEqual(p2f3.both_not_stated, false);
    }
  }
  assert.strictEqual(diag.total, 65, 'Must evaluate all 65 E-ASSUME fact rows across 4 runs');
  assert.strictEqual(diag.p16NotStatedEnf, 3, '43362 57971 (NOT STATED) + 43407 59474 & 59475 (NAMES SCATTERED) = 3');
  assert.strictEqual(diag.scatteredEnf, 2);
  console.log('       4-run 65-row E-ASSUME diag:', JSON.stringify(diag));

  // Rulings 382/383 Symmetric side-agnostic unit control + single-clause negative control
  const mkSymTest = (side) => compileNode(wf12, 'Assume Check Record', {
    'Judge Contradiction Record': { isExecuted: true, first: () => ({ json: { bodies: [] } }) },
    'Assume Check Build': {
      isExecuted: true,
      first: () => ({
        json: {
          acx_skip: false, run_token: 'SYM', body: { messages: [{}, { content: 'EVERY VERSE THE' }] }, presses: [],
          prem: [
            { side, n: 1, link: 1, r2: false, assumes: 'Mary is of the house of David', quotes: ['To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.'], case_quotes: [] },
            { side, n: 2, link: 2, r2: false, assumes: 'Joseph and David share a single clause', quotes: ['Joseph, thou son of David, fear not to take unto thee Mary thy wife.'], case_quotes: [] },
            { side, n: 3, link: 3, r2: false, assumes: 'coming together means union', quotes: ['before they came together, she was found with child'], case_quotes: [] },
          ],
        },
      }),
    },
    'Panel Payloads': {
      isExecuted: true,
      first: () => ({ json: { bodies: [JSON.stringify({ payload: { judge_seat: 's1', verdict_raw: (side === 'CHALLENGER' ? 'CHALLENGER ' : '') + 'CONCEDED LINKS: 0' } })] } }),
    },
  }, {
    choices: [{
      finish_reason: 'stop',
      message: {
        content: [
          `ASSUME-CHECK: ${side} PREMISE 1 -- FACT 1 "Mary is of the house of David" -- NOT STATED -- None.`,
          `ASSUME-CHECK: ${side} PREMISE 2 -- FACT 1 "Joseph and David share a single clause" -- NOT STATED -- None.`,
          `ASSUME-CHECK: ${side} PREMISE 3 -- FACT 1 "coming together means union" -- NOT STATED -- None.`,
        ].join('\n'),
      },
    }],
  })[0].json.acx;
  const symD = mkSymTest('DEFENDER'), symC = mkSymTest('CHALLENGER');
  assert.strictEqual(symD.facts[0].code, 'NAMES SCATTERED');
  assert.strictEqual(symD.facts[1].code, 'POSSIBLY STATED');
  assert.strictEqual(symD.facts[2].code, 'NO NAMES');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(symD.facts.map(f => [f.code, f.both_not_stated]))), JSON.parse(JSON.stringify(symC.facts.map(f => [f.code, f.both_not_stated]))), 'Ruling 382/383 symmetry broken!');
  assert.strictEqual(symD.items.length, 1);
  assert.strictEqual(symC.items.length, 1);
});

check('B3. Fix 12.3 (BUG-43407-1 & BUG-43407-2): 1307 P2, D2 vs C5 prefix + 1305 D2 possessive APPLIED sync + neg ctrl', () => {
  const txt1307 = [
    'RESULT: UNDERDETERMINED',
    'D2 vs C5 (Matthew 1:22-23): DEFENDER LINK BROKEN (Commitment 7) -- test -- POINT: P2 -- GROUND: [L1] Matthew 1:23',
    'RULING -- P2, D2 vs C5 -- DEFENDER LINK BROKEN (Commitment 7)',
    'APPLIED: requires male begetter; so DEFENDER LINK BROKEN.',
  ].join('\n');
  const ch1307 = [{
    sid: 'S17', ans: 'CHANGE',
    line: 'D2 vs C5 (Matthew 1:22-23): DEFENDER LINK BROKEN (Commitment 7) -- test -- POINT: P2 -- GROUND: [L1] Matthew 1:23',
    to: 'D2 vs C5 (Matthew 1:22-23): UNDERDETERMINED -- test -- POINT: P2 -- GROUND: [L1] Matthew 1:23',
  }];
  const r11a = M11.sbApply2024('sol62', txt1307, { verdict_tag: 'BROKEN' }, ch1307, null);
  const r12a = M12.sbApply2024('sol62', txt1307, { verdict_tag: 'BROKEN' }, ch1307, null);
  assert.ok(/RULING -- P2, D2 vs C5 -- DEFENDER LINK BROKEN/.test(r11a.text), 'Rev 11 misses P2, prefix');
  assert.ok(/RULING -- P2, D2 vs C5 -- UNDERDETERMINED \(derived by the engine/.test(r12a.text), 'Rev 12 syncs P2, RULING');
  assert.ok(/APPLIED: requires male begetter; so UNDERDETERMINED(?:\s*\(Commitment 7\))?\./.test(r12a.text), 'Rev 12 syncs P2, APPLIED');

  const txt1305 = [
    'RESULT: CHALLENGER WINS',
    'D2 vs C5 (John 1:14): DEFENDER LINK BROKEN -- test -- POINT: P2 -- GROUND: [L1] Matthew 1:23',
    'RULING -- D2 vs C5 -- DEFENDER LINK BROKEN',
    "APPLIED: human father required; so D2's required human father is broken.",
  ].join('\n');
  const ch1305 = [{
    sid: 'S22', ans: 'CHANGE',
    line: 'D2 vs C5 (John 1:14): DEFENDER LINK BROKEN -- test -- POINT: P2 -- GROUND: [L1] Matthew 1:23',
    to: 'D2 vs C5 (John 1:14): UNDERDETERMINED -- test -- POINT: P2 -- GROUND: [L1] Matthew 1:23',
  }];
  const r11b = M11.sbApply2024('qwen4max', txt1305, { verdict_tag: 'BROKEN' }, ch1305, null);
  const r12b = M12.sbApply2024('qwen4max', txt1305, { verdict_tag: 'BROKEN' }, ch1305, null);
  assert.ok(r11b.text.includes("D2's required human father is broken."), 'Rev 11 misses possessive APPLIED tail');
  assert.ok(r12b.text.includes('APPLIED: human father required; so UNDERDETERMINED.'), 'Rev 12 syncs possessive APPLIED tail');

  // Negative controls: unrelated RULING P2, D9 vs C9 (unchanged pair) untouched
  const txtNeg = txt1307 + '\nRULING -- P2, D9 vs C9 -- DEFENDER LINK BROKEN (Commitment 7)\nAPPLIED: unrelated; so DEFENDER LINK BROKEN.';
  const r12n = M12.sbApply2024('sol62', txtNeg, { verdict_tag: 'BROKEN' }, ch1307, null);
  assert.ok(r12n.text.includes('RULING -- P2, D9 vs C9 -- DEFENDER LINK BROKEN (Commitment 7)'));
  assert.ok(r12n.text.includes('APPLIED: unrelated; so DEFENDER LINK BROKEN.'));
});

check('B4. Fix 12.4 (BUG-43407-3 pkgRFL + 6.4e-3): normal order, reversed order, and no-G3F negative control', () => {
  const s6 = { seat: 'qwen4max', sid: 'S6', rule: 'E-COL', ans: 'CHANGE', line: 'D5 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN -- test -- POINT: P5 -- GROUND: [L1] Matthew 1:20 "of the Holy Ghost"', to: 'D5 vs C3 (Matthew 1:20): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Matthew 1:20 "of the Holy Ghost"' };
  const s7 = { seat: 'qwen4max', sid: 'S7', rule: 'E-COL', ans: 'CHANGE', line: 'FORCED: D5 vs C3 -- MEANS [DR2]: "orig" -- ANSWER [CR3]: "orig" -- FAILS: "orig" -- CARRIED BY: "of the Holy Ghost"', to: 'RETRACTED: D5 vs C3' };
  const g3 = { seat: 'qwen4max', sid: 'G3', rule: 'E-GATE', ans: 'CHANGE', line: 'D5 vs C3 (Matthew 1:20): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Matthew 1:20 "of the Holy Ghost"', to: 'D5 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN -- new -- POINT: P5 -- GROUND: [L1] Matthew 1:20 "of the Holy Ghost"' };
  const g3f = { seat: 'qwen4max', sid: 'G3F', rule: 'E-GATE', item: 'FORCED', line: 'D5 vs C3 (Matthew 1:20): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Matthew 1:20 "of the Holy Ghost"', ans: 'CHANGE', to: 'FORCED: D5 vs C3 -- MEANS [DR2]: "gate" -- ANSWER [CR3]: "gate" -- FAILS: "gate" -- CARRIED BY: "of the Holy Ghost"', forced_add: true };

  const mkRaw = (lines) => JSON.stringify({
    verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0, challenger_conceded_links: 0, reasoning: lines.join('\n'),
  });
  const normalLines = [
    'KEYSTONE: D6 -- BROKEN', 'WHICH HOLDS: CHALLENGER', 'RESULT: CHALLENGER WINS',
    s6.line, s7.line,
    'D6 vs C4 (Luke 1:34): DEFENDER LINK BROKEN -- test -- POINT: P6 -- GROUND: [L1] Luke 1:34',
    'FORCED: D6 vs C4 -- MEANS [DR2]: "orig6" -- ANSWER [CR3]: "orig6" -- FAILS: "orig6" -- CARRIED BY: "Luke 1:34"',
  ];

  // Rev 11 fails with duplicate FORCED + NOT APPLIED S7
  const r11 = M11.sbApply2024('qwen4max', mkRaw(normalLines), { verdict_tag: 'BROKEN' }, [s6, s7, g3, g3f], null);
  assert.strictEqual(r11.text.match(/^FORCED:\s*D5 vs C3/gm).length, 2, 'Rev 11 reproduces duplicate FORCED');

  // Case A (normal order): exactly 1 FORCED: D5 vs C3 ("gate"), 0 RETRACTED, S7 applied, SCK624=0, D6 vs C4 preserved
  const r12A = M12.sbApply2024('qwen4max', mkRaw(normalLines), { verdict_tag: 'BROKEN' }, [s6, s7, g3, g3f], null);
  assert.strictEqual(r12A.items.length, 0);
  const d5A = r12A.text.match(/^FORCED:\s*D5 vs C3.*/gm) || [];
  assert.strictEqual(d5A.length, 1);
  assert.ok(d5A[0].includes('"gate"'));
  assert.strictEqual((r12A.text.match(/^RETRACTED:/gm) || []).length, 0);
  assert.strictEqual((r12A.text.match(/^FORCED:\s*D6 vs C4/gm) || []).length, 1);
  assert.strictEqual(M12.SCK624.items(r12A.text, 'BROKEN').length, 0);

  // Case B (reversed order: origForced before collision line)
  const revLines = ['KEYSTONE: D6 -- BROKEN', 'WHICH HOLDS: CHALLENGER', 'RESULT: CHALLENGER WINS', s7.line, s6.line];
  const r12B = M12.sbApply2024('qwen4max', mkRaw(revLines), { verdict_tag: 'BROKEN' }, [s6, s7, g3, g3f], null);
  assert.strictEqual(r12B.items.length, 0);
  const d5B = r12B.text.match(/^FORCED:\s*D5 vs C3.*/gm) || [];
  assert.strictEqual(d5B.length, 1);
  assert.ok(d5B[0].includes('"gate"'));

  // Case C (negative control: G3 WITHOUT G3F -> pkgRFL MUST preserve origForced and report S7 NOT APPLIED!)
  const r12C = M12.sbApply2024('qwen4max', mkRaw(normalLines), { verdict_tag: 'BROKEN' }, [s6, s7, g3], null);
  assert.strictEqual(r12C.items.length, 1);
  assert.strictEqual(r12C.items[0].sid + ':' + r12C.items[0].kind, 'S7:NOT APPLIED');
  const d5C = r12C.text.match(/^FORCED:\s*D5 vs C3.*/gm) || [];
  assert.strictEqual(d5C.length, 1);
  assert.ok(d5C[0].includes('"orig"'));
});

check('B5. Fix 12.5 (BUG-43407-4 LIB[3877] Panel Tokens + Salvage Tokens): zero/null/BYOK/free cost controls', () => {
  const mkCalls = (cost, pt, ct, byok, up) => ({
    isExecuted: true,
    all: () => [{
      json: {
        id: 'call-' + cost + '-' + pt + '-' + byok,
        model: 'qwen/qwen4-max',
        usage: {
          prompt_tokens: pt,
          completion_tokens: ct,
          ...(cost !== undefined ? { cost } : {}),
          ...(byok ? { is_byok: true, cost_details: { upstream_inference_cost: up } } : {}),
        },
      },
    }],
  });

  const baseDollar = (sbNode) => ({
    'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'ODV1-43407', regrade: false, dry: false } }) },
    'Build Save Body': { isExecuted: true, first: () => ({ json: { saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } } }) },
    'Send Back Call openrouter': sbNode,
  });

  // 1. Reproduce 43407 call_costs[46]: u.cost=0 with 131335 in / 7221 out
  const out11Zero = compileStub(wf11, P11, 'Panel Tokens', baseDollar(mkCalls(0, 131335, 7221, false, 0)), [])[0].json.calls[0];
  const out12Zero = compileStub(wf12, P12, 'Panel Tokens', baseDollar(mkCalls(0, 131335, 7221, false, 0)), [])[0].json.calls[0];
  assert.strictEqual(out11Zero.f, 'openrouter');
  assert.strictEqual(out11Zero.b, 0, 'Rev 11 erroneously sets b=0 -> src=billed, usd=0');
  assert.strictEqual(out12Zero.f, 'other');
  assert.strictEqual(out12Zero.b, undefined, 'Rev 12 omits b when cost=0 on non-zero tokens so DB falls back to price list');

  // 2. u.cost=null with non-zero tokens
  const out12Null = compileStub(wf12, P12, 'Panel Tokens', baseDollar(mkCalls(null, 5000, 300, false, 0)), [])[0].json.calls[0];
  assert.strictEqual(out12Null.f, 'other');
  assert.strictEqual(out12Null.b, undefined);

  // 3. u.cost=undefined
  const out12Undef = compileStub(wf12, P12, 'Panel Tokens', baseDollar(mkCalls(undefined, 5000, 300, false, 0)), [])[0].json.calls[0];
  assert.strictEqual(out12Undef.f, 'other');
  assert.strictEqual(out12Undef.b, undefined);

  // 4. Positive billed + BYOK upstream_inference_cost
  const out12Pos = compileStub(wf12, P12, 'Panel Tokens', baseDollar(mkCalls(0.042, 5000, 300, true, 0.01)), [])[0].json.calls[0];
  assert.strictEqual(out12Pos.f, 'openrouter');
  assert.ok(Math.abs(out12Pos.b - 0.052) < 1e-12);

  // 5. Legitimate 0 tokens + u.cost=0
  const out12Empty = compileStub(wf12, P12, 'Panel Tokens', baseDollar(mkCalls(0, 0, 0, false, 0)), [])[0].json.calls[0];
  assert.strictEqual(out12Empty.f, 'openrouter');
  assert.strictEqual(out12Empty.b, 0);

  // 6. Salvage Tokens stub identical (ASK 641)
  const salZero = compileStub(wf12, P12, 'Panel Tokens', baseDollar(mkCalls(0, 131335, 7221, false, 0)), []);
  assert.strictEqual(wf12.nodes.find(n => n.name === 'Salvage Tokens').parameters.jsCode, wf12.nodes.find(n => n.name === 'Panel Tokens').parameters.jsCode);
  assert.strictEqual(salZero[0].json.calls[0].b, undefined);
});

// ============================================================================
// SECTION C: 9-Run Verdict Sweep (43236..43407) & Ruling 382/383 Symmetry
// ============================================================================
console.log('\n=== SECTION C: 9-Run Non-Regression Sweep (43236..43407) & Neutrality ===');

check('C1. 8-Run full sweep (43236, 43279, 43296, 43310, 43362, 43379, 43390, 43407) + 43262 replay rows: zero unexpected regressions & Ruling 382/383 symmetry', () => {
  const runs = ['43236', '43279', '43296', '43310', '43362', '43379', '43390', '43407'];
  let filesChecked = 0, agDiffs = 0, clrDiffs = 0, layDiffs = 0, kunxDiffs = 0, pabDiffs = 0, sckDiffs = 0;

  for (const run of runs) {
    const dir = path.join(ROOT, 'inputs', 'audit_' + run);
    const rounds = loadRounds(dir);
    const jJson = path.join(dir, 'judgments.json');
    const items = fs.existsSync(jJson)
      ? JSON.parse(fs.readFileSync(jJson, 'utf8')).map(j => ({ txt: j.verdict_raw, vtag: j.verdict_tag || 'BROKEN' }))
      : fs.readdirSync(dir).filter(x => x.startsWith('judge_') && x.endsWith('.md')).sort().map(x => {
          const fullPath = path.join(dir, x);
          const rawPrefix = fs.readFileSync(fullPath, 'utf8').replace(/\r\n/g, '\n');
          let vtag = 'BROKEN';
          try { const obj = JSON.parse(rawPrefix.slice(0, rawPrefix.indexOf('\n}\n') + 2)); if (obj.verdict_tag) vtag = obj.verdict_tag; } catch (e) {}
          return { txt: readVerdictText(fullPath), vtag };
        });

    for (const { txt, vtag } of items) {
      filesChecked++;
      if (JSON.stringify(M11.gateAnsGround2024(txt).map(x => x.key)) !== JSON.stringify(M12.gateAnsGround2024(txt).map(x => x.key))) agDiffs++;
      for (const sd of ['DEFENDER', 'CHALLENGER']) {
        if (JSON.stringify(M11.CLR.read(txt, sd)) !== JSON.stringify(M12.CLR.read(txt, sd))) clrDiffs++;
      }
      if (JSON.stringify(M11.LAY.scan(txt, rounds, {}).map(x => `${x.kind}|${x.label}|${x.adv}`).sort()) !== JSON.stringify(M12.LAY.scan(txt, rounds, {}).map(x => `${x.kind}|${x.label}|${x.adv}`).sort())) layDiffs++;
      if (JSON.stringify(M11.kunxLines(txt, rounds).items.map(x => x.link).sort()) !== JSON.stringify(M12.kunxLines(txt, rounds).items.map(x => x.link).sort())) kunxDiffs++;
      if (JSON.stringify(M11.PAB.check(txt, rounds).map(x => `${x.label}|${x.ref}`).sort()) !== JSON.stringify(M12.PAB.check(txt, rounds).map(x => `${x.label}|${x.ref}`).sort())) pabDiffs++;
      if (JSON.stringify(M11.SCK624.items(txt, vtag).map(x => `${x.key}|${x.send}`).sort()) !== JSON.stringify(M12.SCK624.items(txt, vtag).map(x => `${x.key}|${x.send}`).sort())) sckDiffs++;
    }
  }
  // Also sweep 43262 replay rows (judge-side functions; no round files in audit_43262)
  const r262 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43262', 'replay_rows_353_358.json'), 'utf8'));
  for (const row of r262) {
    filesChecked++;
    const txt = row.verdict_raw || '', vtag = row.verdict_tag || 'BROKEN';
    if (JSON.stringify(M11.gateAnsGround2024(txt).map(x => x.key)) !== JSON.stringify(M12.gateAnsGround2024(txt).map(x => x.key))) agDiffs++;
    for (const sd of ['DEFENDER', 'CHALLENGER']) {
      if (JSON.stringify(M11.CLR.read(txt, sd)) !== JSON.stringify(M12.CLR.read(txt, sd))) clrDiffs++;
    }
    if (JSON.stringify(M11.SCK624.items(txt, vtag).map(x => `${x.key}|${x.send}`).sort()) !== JSON.stringify(M12.SCK624.items(txt, vtag).map(x => `${x.key}|${x.send}`).sort())) sckDiffs++;
  }
  assert.strictEqual(agDiffs, 0);
  assert.strictEqual(clrDiffs, 0);
  assert.strictEqual(layDiffs, 0);
  assert.strictEqual(kunxDiffs, 0);
  assert.strictEqual(pabDiffs, 0);
  assert.strictEqual(sckDiffs, 0);
  console.log(`       Swept ${filesChecked} judge verdicts across 8 full runs + 43262 replay rows (ag=0, clr=0, lay=0, kunx=0, pab=0, sck=0).`);
});

(async () => {
  for (const fn of pendingChecks) await fn();
  console.log('\n============================================================');
  console.log(`VERIFY REV 12 SUMMARY: passed=${passed} failed=${failed}`);
  process.exit(failed ? 1 : 0);
})();
