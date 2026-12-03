#!/usr/bin/env node
'use strict';
/**
 * Independent offline verification & replay suite for Revision 30 (REV30-UXDROP-SCOPE-FIX).
 *
 * Works in:
 *   1. Default workspace mode (reads `live_snapshots/wf_main_rev29_readback.json` + child)
 *   2. `--force-revert-fallback` mode (reconstructs base from `wf_main_rev30_candidate.json` + `revert_rev30.json`)
 *   3. Clean-worktree isolated temp dir (with only candidate/, manifest, ops, revert, ast_scope_audit.js)
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const ROOT = path.resolve(__dirname, '..', '..');
const FORCE_REVERT = process.argv.includes('--force-revert-fallback');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function sha256(v) {
  return crypto.createHash('sha256').update(Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8')).digest('hex');
}
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}
function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map(n => [
    n.name,
    n.type !== undefined ? n.type : null,
    (n.parameters && n.parameters.jsCode !== undefined) ? n.parameters.jsCode : '',
  ]);
  nodes.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  const payload = pyJsonDumps({ connections: wf.connections || {}, nodes });
  return {
    md5: crypto.createHash('md5').update(payload, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(payload, 'utf8'),
  };
}
function checkGuardrails(text) {
  return {
    emDash: (text.match(/\u2014/g) || []).length,
    cr: (text.match(/\r/g) || []).length,
    r040: (text.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) || []).length,
    s3: (text.match(/\b(?:D|C)[1-4]\s*\/\s*(?:D|C)[1-4]\b/g) || []).length,
  };
}

const libcore = fs.existsSync(path.join(ROOT, 'tools', 'libcore.js'))
  ? require(path.join(ROOT, 'tools', 'libcore.js'))
  : (() => {
      function splitLib(code) {
        const a = code.indexOf('\n/*LIB*/'), b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
        return {
          header: code.slice(0, a),
          libJson: code.slice(a + 8, b),
          mapJson: code.slice(b + 8, c),
          tail: code.slice(c + 8),
          lines: JSON.parse(code.slice(a + 8, b)),
          map: JSON.parse(code.slice(b + 8, c)),
        };
      }
      function rebuild(lines, entry) {
        return entry.p.map(e => typeof e === 'number' ? lines[e] : typeof e[0] === 'string' ? e[0] : lines.slice(e[0], e[1] + 1).join('\n')).join('\n');
      }
      function libSha16(lines) { return sha256(JSON.stringify(lines)).slice(0, 16); }
      function mapSha16(map, role) {
        const keys = Object.keys(map).filter(k => !role || (role === 'engine')).sort();
        const obj = {};
        for (const k of keys) obj[k] = map[k];
        return sha256(JSON.stringify(obj)).slice(0, 16);
      }
      function isStub(code) { return typeof code === 'string' && /\/\*LIB\*\/|pkgLIB:/.test(code); }
      function verifyIdx(parts) {
        const code = parts.header + '\n/*LIB*/' + parts.libJson + '\n/*MAP*/' + parts.mapJson + '\n/*END*/' + parts.tail;
        const a = code.indexOf('\n/*LIB*/') + 8, b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
        const mi = code.indexOf('\n/*MIDX*/\n', c), li = code.indexOf('\n/*LIDX*/', c), le = li >= 0 ? code.indexOf('\n', li + 9) : -1;
        return { ok: a >= 8 && b > a && c > b && mi >= c && li > mi && le > li };
      }
      return { splitLib, rebuild, libSha16, mapSha16, isStub, verifyIdx };
    })();

const astModPath = fs.existsSync(path.join(OUT_DIR, 'ast_scope_audit.js'))
  ? path.join(OUT_DIR, 'ast_scope_audit.js')
  : null;
assert(astModPath, 'ast_scope_audit.js must exist alongside verify_rev30_uxdrop_scope_fix.js');
const { analyzeScope } = require(astModPath);

const TARGET_CONSUMERS = [
  'Alternate Cure Normalize',
  'Alternate Merge Seat',
  'Cure Check',
  'Cure Normalize',
  'Panel Cure Check',
  'Panel Cure Normalize 1',
  'Panel Cure Normalize 2',
  'Panel Cure Normalize 3',
  'R2 Alternate Cure Normalize',
  'R2 Alternate Merge Seat',
];

function applyUpdateOps(wfObj, opsObj) {
  const next = JSON.parse(JSON.stringify(wfObj));
  for (const op of opsObj.operations) {
    assert.strictEqual(op.type, 'updateNode');
    const nd = next.nodes.find(n => n.name === op.nodeName && n.id === op.nodeId);
    assert(nd, 'Node not found for op: ' + op.nodeName);
    if (op.updates && op.updates.parameters) {
      for (const [k, v] of Object.entries(op.updates.parameters)) nd.parameters[k] = v;
    }
  }
  return next;
}

function makeMockDollar(libCode, overrides = {}) {
  const nodes = {
    'Shared Library': {
      isExecuted: true,
      params: { jsCode: libCode },
      first: () => ({ json: { jsCode: libCode } }),
      all: () => [{ json: { jsCode: libCode } }],
    },
    'Init Seats': {
      isExecuted: true,
      first: () => ({
        json: {
          run_token: 'ODV1-44610-REPLAY',
          qualify_alternate: false,
          panel_expected: ['qwen4max', 'hydrogen', 'gemini'],
        },
      }),
      all: () => [{ json: { run_token: 'ODV1-44610-REPLAY', qualify_alternate: false } }],
    },
    'Assume Check Record': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Cited Verses': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'QR Merge': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Send Back Record': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Gate Record': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Reread Record': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Enforcer Record': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Judge Enforcer Record': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    'Panel Check': { isExecuted: false, first: () => ({ json: {} }), all: () => [] },
    ...overrides,
  };
  const fn = name => {
    if (nodes[name]) return nodes[name];
    return {
      isExecuted: false,
      params: {},
      first: () => ({ json: {} }),
      all: () => [],
      itemMatching: () => ({ json: {} }),
    };
  };
  return fn;
}

/**
 * Extract bound `cureVerdicts` directly from any rebuilt consumer MAP source
 * without modifying any logic inside `cureVerdicts` or its helpers.
 */
function loadBoundCureVerdicts(rebuiltSrc, libCode) {
  let entryIdx = rebuiltSrc.indexOf('\nreturn $input.all().map(');
  if (entryIdx < 0) entryIdx = rebuiltSrc.indexOf('\nconst all=base.debate_rule_violations||[]');
  if (entryIdx < 0) entryIdx = rebuiltSrc.indexOf('\nconst PP=$(\'Panel Payloads\')');
  if (entryIdx < 0) entryIdx = rebuiltSrc.indexOf('\nlet AP=[],CN=[];');
  assert(entryIdx > 0, 'Could not locate driver entry in consumer source');

  // Keep function declarations after driver (like __af330, wnOff390) cleanly hoisted
  const wrapped = rebuiltSrc.slice(0, entryIdx) +
    '\nreturn { cureVerdicts };\n' +
    rebuiltSrc.slice(entryIdx);

  const $mock = makeMockDollar(libCode);
  const $input = { all: () => [], first: () => ({ json: {} }) };
  const fn = new Function('$', '$input', wrapped);
  const exportsObj = fn($mock, $input);
  assert(exportsObj && typeof exportsObj.cureVerdicts === 'function', 'cureVerdicts not captured');
  return exportsObj.cureVerdicts;
}

const results = [];
function runTest(id, desc, fn) {
  fn();
  results.push({ id, status: 'PASS', desc });
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest.json'), 'utf8'));
  const candMain = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'wf_main_rev30_candidate.json'), 'utf8'));
  const updateOps = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'update_workflow_ops_rev30.json'), 'utf8'));
  const revertOps = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'revert_rev30.json'), 'utf8'));

  const diskBasePath = path.join(ROOT, 'live_snapshots', 'wf_main_rev29_readback.json');
  const usingFallback = FORCE_REVERT || !fs.existsSync(diskBasePath);
  const baseMain = usingFallback
    ? applyUpdateOps(candMain, revertOps)
    : JSON.parse(fs.readFileSync(diskBasePath, 'utf8'));

  const candLib = candMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const baseLib = baseMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const candParts = libcore.splitLib(candLib);
  const baseParts = libcore.splitLib(baseLib);

  // T1: Metadata, Parity, Ops, Revert & Node Hashes
  runTest('T1', 'Workflow canon_md5, ops/revert exact parity, and exact 1-node Main diff + 10 MAP sources', () => {
    const baseCanon = canonMd5(baseMain);
    const candCanon = canonMd5(candMain);
    assert.strictEqual(baseCanon.md5, manifest.base_canon_md5);
    assert.strictEqual(baseCanon.bytes, manifest.base_canon_bytes);
    assert.strictEqual(candCanon.md5, manifest.candidate_canon_md5);
    assert.strictEqual(candCanon.bytes, manifest.candidate_canon_bytes);
    assert.strictEqual(libcore.libSha16(candParts.lines), manifest.lib_sha16);
    assert.strictEqual(libcore.libSha16(baseParts.lines), manifest.base_lib_sha16);

    const applied = applyUpdateOps(baseMain, updateOps);
    assert.strictEqual(canonMd5(applied).md5, candCanon.md5);
    assert.strictEqual(pyJsonDumps(applied), pyJsonDumps(candMain));

    const reverted = applyUpdateOps(candMain, revertOps);
    assert.strictEqual(canonMd5(reverted).md5, baseCanon.md5);
    assert.strictEqual(pyJsonDumps(reverted), pyJsonDumps(baseMain));

    // Verify exact 1 modified node in Main & 0 unintended diffs across remaining 498
    const modNodes = [];
    for (const cn of candMain.nodes) {
      const bn = baseMain.nodes.find(x => x.name === cn.name);
      assert(bn);
      if (pyJsonDumps(bn) !== pyJsonDumps(cn)) modNodes.push(cn.name);
    }
    assert.deepStrictEqual(modNodes, ['Shared Library']);
    assert.strictEqual(manifest.modified_node_count, 1);
    assert.deepStrictEqual(manifest.modified_nodes, ['Shared Library']);
    assert.strictEqual(JSON.stringify(candMain.connections), JSON.stringify(baseMain.connections));

    // Verify canonical UTF-8 node_hashes for Shared Library
    const bLibNode = baseMain.nodes.find(n => n.name === 'Shared Library');
    const cLibNode = candMain.nodes.find(n => n.name === 'Shared Library');
    const nh = manifest.node_hashes['Shared Library'];
    assert.strictEqual(nh.before_sha256, sha256(pyJsonDumps(bLibNode.parameters)));
    assert.strictEqual(nh.after_sha256, sha256(pyJsonDumps(cLibNode.parameters)));
    assert.strictEqual(nh.before_js_sha256, sha256(bLibNode.parameters.jsCode));
    assert.strictEqual(nh.after_js_sha256, sha256(cLibNode.parameters.jsCode));

    // Verify exact 10 changed MAP sources out of 82
    const mapDiffs = [];
    for (const k of Object.keys(candParts.map)) {
      const bs = libcore.rebuild(baseParts.lines, baseParts.map[k]);
      const cs = libcore.rebuild(candParts.lines, candParts.map[k]);
      if (bs !== cs) {
        mapDiffs.push(k);
        assert.strictEqual(cs.length, bs.length);
      }
    }
    assert.deepStrictEqual(mapDiffs.sort(), TARGET_CONSUMERS.slice().sort());

    // Confirm hoist placement: decl moved out of LIB[1220] into LIB[1219] above if(x.rule==='K-UNX'&&x.a)
    assert(candParts.lines[1219].includes("const __uxDropSz="));
    assert(candParts.lines[1219].includes("const __uxRestOk="));
    assert(candParts.lines[1219].indexOf("const __uxDropSz=") < candParts.lines[1219].indexOf("if(x.rule==='K-UNX'&&x.a){"));
    assert(!candParts.lines[1220].includes("const __uxDropSz="));
    assert(!candParts.lines[1220].includes("const __uxRestOk="));
  });

  // T2: Full Index, MAP Length & AsyncFunction Compile Check (+ Unpack when tools available)
  runTest('T2', 'Index verification, all 82 MAP entries + all non-stub Code nodes compile cleanly', () => {
    assert.strictEqual(libcore.verifyIdx(candParts).ok, true);
    for (const k of Object.keys(candParts.map)) {
      const rebuilt = libcore.rebuild(candParts.lines, candParts.map[k]);
      assert.strictEqual(rebuilt.length, candParts.map[k].n);
      new AsyncFunction('$', '$input', rebuilt);
    }
    for (const n of candMain.nodes) {
      if (n.name === 'Shared Library') continue;
      if (n.parameters && typeof n.parameters.jsCode === 'string') {
        new AsyncFunction('$', '$input', n.parameters.jsCode);
      }
    }
    const unpackMod = path.join(ROOT, 'tools', 'unpack_lib.js');
    if (!FORCE_REVERT && fs.existsSync(unpackMod)) {
      const { unpack } = require(unpackMod);
      const um = unpack(path.join(OUT_DIR, 'wf_main_rev30_candidate.json'), null);
      assert(um.report.ok, 'unpack_lib Main failed: ' + JSON.stringify(um.report.failures));
      const childSnap = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
      if (fs.existsSync(childSnap)) {
        const uc = unpack(childSnap, null, { libFrom: path.join(OUT_DIR, 'wf_main_rev30_candidate.json') });
        assert(uc.report.ok, 'unpack_lib Child failed: ' + JSON.stringify(uc.report.failures));
      }
    }
  });

  // T3: AST Scope Audit Regression Proof (Live = 20 hits; Rev 30 = 0 hits)
  runTest('T3', 'AST scope audit catches 20 hits on Live Rev 29 and 0 OUT_OF_SCOPE_LEXICAL / 0 SAME_BLOCK_TDZ on Rev 30', () => {
    let baseOos = 0;
    for (const k of Object.keys(baseParts.map)) {
      const res = analyzeScope(libcore.rebuild(baseParts.lines, baseParts.map[k]), { params: ['$', '$input'] });
      baseOos += res.findings.filter(f => f.kind === 'OUT_OF_SCOPE_LEXICAL').length;
    }
    assert.strictEqual(baseOos, 20, 'Expected 20 OUT_OF_SCOPE_LEXICAL hits on Live Rev 29');

    let candOos = 0, candTdz = 0;
    for (const k of Object.keys(candParts.map)) {
      const res = analyzeScope(libcore.rebuild(candParts.lines, candParts.map[k]), { params: ['$', '$input'] });
      candOos += res.findings.filter(f => f.kind === 'OUT_OF_SCOPE_LEXICAL').length;
      candTdz += res.findings.filter(f => f.kind === 'SAME_BLOCK_TDZ').length;
    }
    for (const n of candMain.nodes) {
      if (n.name === 'Shared Library') continue;
      const code = n.parameters && n.parameters.jsCode;
      if (typeof code !== 'string' || libcore.isStub(code)) continue;
      const res = analyzeScope(code, { params: ['$', '$input', '$json', '$execution', '$runIndex', 'items'] });
      candOos += res.findings.filter(f => f.kind === 'OUT_OF_SCOPE_LEXICAL').length;
      candTdz += res.findings.filter(f => f.kind === 'SAME_BLOCK_TDZ').length;
    }
    assert.strictEqual(candOos, 0);
    assert.strictEqual(candTdz, 0);
  });

  // T4: Unit & Matrix Execution Across ALL 10 Rebuilt Consumers (Live crashes vs Rev 30 passes)
  runTest('T4', 'All 10 rebuilt consumers: Live throws ReferenceError on plain K-UNX; Rev 30 passes all K-UNX / K-UNX-A / E-ASM / count-0 cases', () => {
    for (const consumerName of TARGET_CONSUMERS) {
      const liveCv = loadBoundCureVerdicts(libcore.rebuild(baseParts.lines, baseParts.map[consumerName]), baseLib);
      const candCv = loadBoundCureVerdicts(libcore.rebuild(candParts.lines, candParts.map[consumerName]), candLib);

      const singlePlainItem = [{
        rule: 'K-UNX',
        side: 'DEFENDER',
        link: 'DEFENDER premise 1',
        premise: 1,
        kinds: ['L1', 'L2'],
        conc: 4,
      }];

      const resp1 = 'RESPONSE: DEFENDER premise 1 | dropped and recounted\n';
      const resp4 = [1, 2, 4, 6].map(n => 'RESPONSE: DEFENDER premise ' + n + ' | dropped and recounted').join('\n') + '\n';

      // (a0) LIVE Rev 29 MUST throw ReferenceError: __uxDropSz is not defined!
      assert.throws(
        () => liveCv(singlePlainItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 2\n' }, {}, {}),
        err => err instanceof ReferenceError && /__uxDropSz is not defined/.test(err.message),
        consumerName + ': Live Rev 29 did not throw expected ReferenceError'
      );

      // (a1) Rev 30 plain !x.a K-UNX over-drop without RESTATED -> UNCURED (never throws!)
      const rOver = candCv(singlePlainItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 2\n' }, {}, {});
      assert.strictEqual(rOver.length, 1);
      assert.strictEqual(rOver[0].status, 'UNCURED');
      assert(rOver[0].why.includes('lowers the count by 2 from 4 while this rule drops 1 premise(s)'), consumerName + ' rOver why: ' + rOver[0].why);

      // (a2) Rev 30 plain !x.a K-UNX exact drop (4 -> 3, drops 1) -> CURED
      const rExact = candCv(singlePlainItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 3\n' }, {}, {});
      assert.strictEqual(rExact[0].status, 'CURED');
      assert(rExact[0].why.includes('CORRECTED COUNT 3 takes the premise out of the count'));

      // (a3) Rev 30 plain !x.a K-UNX over-drop WITH valid RESTATED CONCEDED LINKS naming kept premises -> CURED
      const rRestOk = candCv(
        singlePlainItem,
        { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 2\nRESTATED: CONCEDED LINKS: 2 -- premise 3: UNEXHIBITED; premise 4: UNEXHIBITED\n' },
        {},
        {}
      );
      assert.strictEqual(rRestOk[0].status, 'CURED');

      // (a4) Run 44610 Seat 34 neon multi-premise shape: 4 K-UNX items [1,2,4,6], conc=4, CORRECTED COUNT 1 (drop 3 <= 4) -> CURED
      const neonItems = [1, 2, 4, 6].map(n => ({
        rule: 'K-UNX',
        side: 'DEFENDER',
        link: 'DEFENDER premise ' + n,
        premise: n,
        kinds: ['L1', 'L2'],
        conc: 4,
      }));
      const rNeon4 = candCv(neonItems, { ok: true, text: resp4 + 'CORRECTED COUNT: DEFENDER 1\n' }, {}, {});
      assert.strictEqual(rNeon4.length, 4);
      assert(rNeon4.every(x => x.status === 'CURED'));

      // (a5) Multi-premise drop exceeded (conc=6, 4 K-UNX items, CORRECTED COUNT: DEFENDER 1 -> drops 5 > 4, no restated) -> UNCURED
      const neonOverItems = [1, 2, 4, 6].map(n => ({
        rule: 'K-UNX',
        side: 'DEFENDER',
        link: 'DEFENDER premise ' + n,
        premise: n,
        kinds: ['L1', 'L2'],
        conc: 6,
      }));
      const rNeonOver = candCv(neonOverItems, { ok: true, text: resp4 + 'CORRECTED COUNT: DEFENDER 1\n' }, {}, {});
      assert(rNeonOver.every(x => x.status === 'UNCURED' && x.why.includes('while this rule drops 4 premise(s)')));

      // (b1) x.a K-UNX-A path intact
      const xAItem = [{ rule: 'K-UNX', a: 'INF', side: 'DEFENDER', link: 'DEFENDER premise 1', premise: 1, kinds: ['L1'], conc: 3 }];
      const rXAOver = candCv(xAItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 1\n' }, {}, {});
      assert.strictEqual(rXAOver[0].status, 'UNCURED');
      assert(rXAOver[0].why.includes('TRIAL rule (K-UNX-A)'));
      const rXAExact = candCv(xAItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 2\n' }, {}, {});
      assert.strictEqual(rXAExact[0].status, 'CURED');

      // (b2) E-ASM path intact
      const eAsmItem = [{ rule: 'K-UNX', a: 'ASM', asm: 'Joseph begat', side: 'DEFENDER', link: 'DEFENDER premise 1', premise: 1, kinds: ['L1'], conc: 3 }];
      const rEAsmOver = candCv(eAsmItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 1\n' }, {}, {});
      assert.strictEqual(rEAsmOver[0].status, 'UNCURED');
      assert(rEAsmOver[0].why.includes('TRIAL rule (E-ASM)'));
      const rEAsmExact = candCv(eAsmItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 2\n' }, {}, {});
      assert.strictEqual(rEAsmExact[0].status, 'CURED');

      // (c) CORRECTED COUNT 0 path intact for all three (plain K-UNX, K-UNX-A, E-ASM)
      assert.strictEqual(candCv(singlePlainItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 0\n' }, {}, {})[0].status, 'CURED');
      assert.strictEqual(candCv(xAItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 0\n' }, {}, {})[0].status, 'CURED');
      assert.strictEqual(candCv(eAsmItem, { ok: true, text: resp1 + 'CORRECTED COUNT: DEFENDER 0\n' }, {}, {})[0].status, 'CURED');
    }
  });

  // T5: Real Unmodified Runtime Stub End-to-End Execution (Main Alternate Merge Seat + Child R2 Alternate Merge Seat)
  const mergeStubCode = candMain.nodes.find(n => n.name === 'Alternate Merge Seat').parameters.jsCode;
  const childSnapPath = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
  const r2MergeStubCode = fs.existsSync(childSnapPath)
    ? JSON.parse(fs.readFileSync(childSnapPath, 'utf8')).nodes.find(n => n.name === 'R2 Alternate Merge Seat').parameters.jsCode
    : null;

  async function execMergeStub(stubCode, libCode, isR2) {
    const fakePanelBody = JSON.stringify({
      payload: {
        judge_seat: 'panel-3-gemini',
        judge_api_model: 'google/gemini-4',
        verdict_tag: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        conceded_links: 0,
        challenge_standing: 'SELF-SUPPORTED',
        challenger_conceded_links: 0,
        drv_uncured: 0,
        verdict_raw: 'BROKEN',
      },
    });
    const fakeAltBody = JSON.stringify({
      payload: {
        judge_seat: isR2 ? 'r2_alt_34_neon' : 'early_alt_34_neon',
        judge_api_model: 'google/gemini-4-neon',
        verdict_tag: 'BROKEN',
        defense_standing: 'COLLAPSED',
        conceded_links: 4,
        challenge_standing: 'PROP-DEPENDENT',
        challenger_conceded_links: 1,
        drv_uncured: 1,
        verdict_raw:
          'BROKEN\nDEFENSE STANDING: COLLAPSED -- L=5 c=4\nCONCEDED LINKS: 4 -- Premise 1 UNEXHIBITED\nCHALLENGER CONCEDED LINKS: 1 -- Premise 5 UNEXHIBITED',
      },
    });
    const payloadPrefix = isR2 ? 'R2 ' : '';
    const $mock = makeMockDollar(libCode, {
      'Panel Cure Check': {
        isExecuted: true,
        first: () => ({
          json: {
            bodies: [fakePanelBody],
            summary: [{ seat: 'panel-3-gemini', drv: [], api_model: 'google/gemini-4' }],
            enforcer_log: [],
            panel_effective: ['panel-3-gemini'],
          },
        }),
      },
      ...(isR2 ? {
        'Alternate Pass In': {
          isExecuted: true,
          first: () => ({ json: { pass: { lib: libCode } } }),
        },
        'R2 Alternate Payloads': {
          isExecuted: true,
          all: () => [{
            json: {
              ok: true,
              alt: { idx: 0, seat: 'r2_alt_34_neon', removed_seat: 'panel-3-gemini', api_model: 'google/gemini-4-neon', qualify: false },
              body: fakeAltBody,
              drv: [{ rule: 'K-UNX', side: 'DEFENDER', link: 'DEFENDER premise 1', premise: 1, kinds: ['L1', 'L2'], conc: 4 }],
              summary: { seat: 'r2_alt_34_neon', api_model: 'google/gemini-4-neon' },
            },
          }],
        },
        'R2 Alternate Cure Normalize': {
          isExecuted: true,
          all: (outIdx, runIdx) => runIdx === 0 ? [{
            json: {
              cure: { who: 'alternate', k: 0, broken: {}, rounds: {} },
              reply: { ok: true, text: 'RESPONSE: DEFENDER premise 1 | dropped and recounted\nCORRECTED COUNT: DEFENDER 2\n' },
              fum: false,
            },
          }] : [],
        },
      } : {
        'Alternate Payloads': {
          isExecuted: true,
          all: () => [{
            json: {
              ok: true,
              alt: { idx: 0, seat: 'early_alt_34_neon', removed_seat: 'panel-3-gemini', api_model: 'google/gemini-4-neon', qualify: false },
              body: fakeAltBody,
              drv: [{ rule: 'K-UNX', side: 'DEFENDER', link: 'DEFENDER premise 1', premise: 1, kinds: ['L1', 'L2'], conc: 4 }],
              summary: { seat: 'early_alt_34_neon', api_model: 'google/gemini-4-neon' },
            },
          }],
        },
        'Alternate Cure Normalize': {
          isExecuted: true,
          all: (outIdx, runIdx) => runIdx === 0 ? [{
            json: {
              cure: { who: 'alternate', k: 0, broken: {}, rounds: {} },
              reply: { ok: true, text: 'RESPONSE: DEFENDER premise 1 | dropped and recounted\nCORRECTED COUNT: DEFENDER 2\n' },
              fum: false,
            },
          }] : [],
        },
      }),
    });
    const $input = { all: () => [], first: () => ({ json: {} }) };
    return await new AsyncFunction('$', '$input', stubCode)($mock, $input);
  }

  let liveStubErr = null;
  try {
    await execMergeStub(mergeStubCode, baseLib, false);
  } catch (e) {
    liveStubErr = e;
  }
  assert(liveStubErr instanceof ReferenceError && /__uxDropSz is not defined/.test(liveStubErr.message),
    'Live Alternate Merge Seat stub did not reproduce ReferenceError: ' + (liveStubErr && liveStubErr.message));
  const candStubOut = await execMergeStub(mergeStubCode, candLib, false);
  assert(Array.isArray(candStubOut) && candStubOut[0] && candStubOut[0].json);
  assert.strictEqual(candStubOut[0].json.summary[0].cure[0].status, 'UNCURED');
  assert(candStubOut[0].json.summary[0].cure[0].why.includes('while this rule drops 1 premise(s)'));

  if (r2MergeStubCode) {
    let liveR2Err = null;
    try {
      await execMergeStub(r2MergeStubCode, baseLib, true);
    } catch (e) {
      liveR2Err = e;
    }
    assert(liveR2Err instanceof ReferenceError && /__uxDropSz is not defined/.test(liveR2Err.message));
    const candR2Out = await execMergeStub(r2MergeStubCode, candLib, true);
    assert.strictEqual(candR2Out[0].json.summary[0].cure[0].status, 'UNCURED');
  }
  results.push({
    id: 'T5',
    status: 'PASS',
    desc: 'End-to-end unmodified stub execution (Main Alternate Merge Seat' + (r2MergeStubCode ? ' + Child R2 Alternate Merge Seat' : '') + '): Live throws ReferenceError, Rev 30 succeeds',
  });

  // T6: Hygiene Guardrails
  runTest('T6', 'Zero U+2014 em dashes, CR, 04.0 reasoning keys, or S3 slash tokens in Rev 30 patch lines', () => {
    const g = checkGuardrails(candParts.lines[1219] + '\n' + candParts.lines[1220]);
    assert.deepStrictEqual(g, { emDash: 0, cr: 0, r040: 0, s3: 0 });
  });

  console.log(JSON.stringify({
    ok: true,
    mode: usingFallback ? (FORCE_REVERT ? 'force_revert_fallback' : 'isolated_revert_fallback') : 'live_snapshot_workspace',
    passed: results.length,
    failed: 0,
    results,
  }, null, 2));
}

main().catch(err => {
  console.error('VERIFY FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
});
