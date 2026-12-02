'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const assert = require('assert');

const OUT_DIR = __dirname;
const ROOT = path.resolve(__dirname, '..', '..');
const libcore = require(path.join(ROOT, 'tools', 'libcore.js'));
const FORCE_REVERT = process.argv.includes('--force-revert-fallback');

function sha256hex(v) {
  return crypto.createHash('sha256').update(v).digest('hex');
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

let pass = 0;
let fail = 0;
function test(name, fn) {
  try {
    fn();
    console.log('[PASS]', name);
    pass++;
  } catch (err) {
    console.error('[FAIL]', name, '-', err && err.stack ? err.stack : err);
    fail++;
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev23_rc_cap48.json'), 'utf8'));
const patch = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'patch_rev23_main.json'), 'utf8'));
const revert = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'revert_main_rev23.json'), 'utf8'));
const candRaw = fs.readFileSync(path.join(OUT_DIR, 'wf_main_rev23_candidate.json'), 'utf8');
const candMain = JSON.parse(candRaw);

const baseMainPath = path.join(ROOT, manifest.base_main.path);
let baseMode = 'live_efde2e31';
let baseMain;
if (!FORCE_REVERT && fs.existsSync(baseMainPath)) {
  baseMain = JSON.parse(fs.readFileSync(baseMainPath, 'utf8'));
} else {
  baseMode = 'revert_fallback';
  baseMain = JSON.parse(candRaw);
  for (const rn of revert.nodes) {
    baseMain.nodes.find(x => x.name === rn.name).parameters.jsCode = rn.jsCode;
  }
}

const candLibCode = candMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const baseLibCode = baseMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const libParsed = libcore.splitLib(candLibCode);
const initCandCode = candMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;
const initBaseCode = baseMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;
const bsbCandCode = candMain.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
const bsbBaseCode = baseMain.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
const bsbAuditLine = bsbCandCode.split('\n').find(l => l.includes('AUDIT: HELD RECORD CAP (record-only)'));

function runInit(code, rcItems) {
  const customData = new Map();
  const $ = name => {
    if (name === 'Shared Library') return { params: { jsCode: candLibCode } };
    if (name === 'Init Seats') {
      return {
        isExecuted: true,
        first: () => ({
          json: {
            run_token: 'ODV1-REV23-TEST',
            topic: 'Did Christ have a biological father?',
            dpos: 'the affirmative',
            cpos: 'the opposing',
            sd: '2026-12-02',
            defender: { profile: 'oracle', engine: 'def' },
            challenger: { profile: 'scholar', engine: 'ch' },
          },
        }),
      };
    }
    if (name === 'Resolve Seats') return { isExecuted: true, first: () => ({ json: { gt: '', tt: '', gl: 0 } }) };
    if (name === 'Retrieve Held Conclusions') {
      if (rcItems === 'THROW') throw new Error('supabase rpc timeout');
      return { isExecuted: true, all: () => rcItems.map(x => ({ json: x })) };
    }
    return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
  };
  const ctx = vm.createContext({
    $,
    $execution: { customData: { set: (k, v) => customData.set(k, v), get: k => customData.get(k) } },
    console,
    Buffer,
    URL,
    URLSearchParams,
  });
  const out = JSON.parse(JSON.stringify(vm.runInContext('(function(){\n' + code + '\n})', ctx)()[0].json));
  return { out, customData };
}

function runBsbAudit(igJson) {
  const FF = [];
  const $ = nm => (nm === 'Init with Guards' ? { isExecuted: true, first: () => ({ json: igJson }) } : { isExecuted: false });
  new Function('$', 'FF', bsbAuditLine)($, FF);
  return FF;
}

function makeRows(n) {
  const rows = [];
  for (let i = 1; i <= n; i++) {
    const isSight = i <= 18 || i > 30;
    rows.push({
      id: i,
      kind: isSight ? 'SIGHT' : 'CONCLUSION',
      status: isSight ? 'SIGHT/ESTABLISHED' : 'CONFIRMED',
      layer: 'L1',
      passage_anchor: 'Romans 1:3',
      conclusion_text: 'Row ' + i + ' text.',
      link_note: i <= 18 ? 'GUARD SET (DG-8)' : (i > 30 ? 'SIGHT LINK (group 1)' : ''),
    });
  }
  return rows;
}

test('T1: Manifest hashes, ONLY 2 nodes changed, exact revert round-trip, Shared Library unchanged, Child 16/16 stubs', () => {
  const bc = canonMd5(baseMain);
  const cc = canonMd5(candMain);
  assert.strictEqual(bc.md5, manifest.base_main.canon_md5);
  assert.strictEqual(bc.bytes, manifest.base_main.canon_bytes);
  assert.strictEqual(cc.md5, manifest.main.canon_md5);
  assert.strictEqual(cc.bytes, manifest.main.canon_bytes);
  assert.strictEqual(candLibCode, baseLibCode);
  assert.strictEqual(libcore.libSha16(libParsed.lines), manifest.main.lib_sha16);
  assert.deepStrictEqual(candMain.connections, baseMain.connections);

  const diffs = [];
  for (const cn of candMain.nodes) {
    const bn = baseMain.nodes.find(x => x.name === cn.name);
    if (JSON.stringify(cn) !== JSON.stringify(bn)) diffs.push(cn.name);
  }
  assert.deepStrictEqual(diffs.sort(), ['Build Save Body', 'Init with Guards']);

  // Verify saveBody RPC columns byte-identical
  const extractSaveBody = src => src.slice(src.indexOf('saveBody:{'), src.indexOf('}}}];', src.indexOf('saveBody:{')));
  assert.strictEqual(extractSaveBody(bsbCandCode), extractSaveBody(bsbBaseCode));

  // Verify revert round-trip
  const revWf = JSON.parse(candRaw);
  for (const rn of revert.nodes) {
    const nd = revWf.nodes.find(x => x.name === rn.name);
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.after_sha256);
    nd.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.before_sha256);
  }
  assert.strictEqual(canonMd5(revWf).md5, manifest.base_main.canon_md5);

  // Guardrails
  const added = patch.ops.map(op => op.replacement.replace(op.target, '')).join('\n');
  assert.strictEqual((added.match(/\u2014/g) || []).length, 0);
  assert.strictEqual((added.match(/\r/g) || []).length, 0);
  assert.strictEqual((added.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length, 0);

  // Live Child 16/16 stubs
  const childPath = path.join(ROOT, manifest.base_child.path);
  if (fs.existsSync(childPath)) {
    const childWf = JSON.parse(fs.readFileSync(childPath, 'utf8'));
    const stubs = childWf.nodes.filter(n => n.type === 'n8n-nodes-base.code' && libcore.isStub(n.parameters.jsCode));
    assert.strictEqual(stubs.length, 16);
    for (const sn of stubs) {
      for (const k of libcore.stubKeys(sn.parameters.jsCode)) {
        const entry = libParsed.map[k];
        const rebuilt = libcore.rebuild(libParsed.lines, entry);
        assert.strictEqual(rebuilt.length, entry.n);
        assert.strictEqual(libcore.compileStubSource(rebuilt, k), null);
      }
    }
  }
});

test('T2: (a) 35-row biological-father topic -> byte-identical prompts, rc_count=35, rc_raw_count=35, 0 audit lines', () => {
  const rows35 = makeRows(35);
  const b = runInit(initBaseCode, rows35);
  const c = runInit(initCandCode, rows35);
  assert.strictEqual(c.out.dsys, b.out.dsys, 'Prompt changed on 35-row topic');
  assert.strictEqual(c.out.csys, b.out.csys, 'Challenger prompt changed on 35-row topic');
  assert.strictEqual(c.out.rc_count, 35);
  assert.strictEqual(c.out.rc_raw_count, 35);
  assert.deepStrictEqual(c.out.rc_dropped_labels, []);
  assert.strictEqual(c.out.rc_rpc_error, null);
  assert.strictEqual(c.customData.get('rc_count'), '35');
  assert.strictEqual(c.customData.get('rc_raw_count'), '35');
  assert.strictEqual(runBsbAudit(c.out).length, 0, 'Unexpected audit line on 35-row topic');
});

test('T3: (b) 45-row topic -> all 45 kept (>40), 0 dropped, 0 audit lines', () => {
  const rows45 = makeRows(45);
  const b = runInit(initBaseCode, rows45);
  const c = runInit(initCandCode, rows45);
  assert.strictEqual(b.out.rc_labels.length, 40, 'Base cap should be 40');
  assert.strictEqual(c.out.rc_labels.length, 45, 'Candidate must keep all 45 rows');
  assert.strictEqual(c.out.rc_count, 45);
  assert.strictEqual(c.out.rc_raw_count, 45);
  assert.deepStrictEqual(c.out.rc_dropped_labels, []);
  assert.strictEqual(runBsbAudit(c.out).length, 0, 'Unexpected audit line on 45-row topic');
});

test('T4: (c) 52-row topic -> 48 kept, 4 dropped labels logged to review_notes', () => {
  const rows52 = makeRows(52);
  const c = runInit(initCandCode, rows52);
  assert.strictEqual(c.out.rc_count, 48);
  assert.strictEqual(c.out.rc_raw_count, 52);
  assert.deepStrictEqual(c.out.rc_dropped_labels, ['S-49', 'S-50', 'S-51', 'S-52']);
  assert.strictEqual(c.customData.get('rc_count'), '48');
  assert.strictEqual(c.customData.get('rc_raw_count'), '52');
  const ff = runBsbAudit(c.out);
  assert.strictEqual(ff.length, 1);
  assert.strictEqual(ff[0], '[AUDIT: HELD RECORD CAP (record-only) -- RAW: 52; KEPT: 48; DROPPED (4): S-49, S-50, S-51, S-52]');
});

test('T5: (d) 0-row and RPC-error cases -> explicit warning logged to review_notes', () => {
  // Case 1: 0 rows returned
  const c0 = runInit(initCandCode, []);
  assert.strictEqual(c0.out.rc_count, 0);
  assert.strictEqual(c0.out.rc_raw_count, 0);
  assert.strictEqual(c0.out.rc_rpc_error, null);
  const ff0 = runBsbAudit(c0.out);
  assert.strictEqual(ff0.length, 1);
  assert.strictEqual(ff0[0], '[AUDIT: HELD RECORD EMPTY/ERROR (record-only) -- 0 ROWS RETURNED (fought without held record); RAW: 0; KEPT: 0]');

  // Case 2: RPC error object returned by HTTP node
  const cErrObj = runInit(initCandCode, [{ error: { message: '502 Bad Gateway' } }]);
  assert.strictEqual(cErrObj.out.rc_count, 0);
  assert.strictEqual(cErrObj.out.rc_raw_count, 0);
  assert.strictEqual(cErrObj.out.rc_rpc_error, '502 Bad Gateway');
  const ffErrObj = runBsbAudit(cErrObj.out);
  assert.strictEqual(ffErrObj.length, 1);
  assert.strictEqual(ffErrObj[0], '[AUDIT: HELD RECORD EMPTY/ERROR (record-only) -- RPC ERROR: 502 Bad Gateway; RAW: 0; KEPT: 0]');

  // Case 3: Exception thrown when reading node
  const cThrow = runInit(initCandCode, 'THROW');
  assert.strictEqual(cThrow.out.rc_rpc_error, 'supabase rpc timeout');
  const ffThrow = runBsbAudit(cThrow.out);
  assert.strictEqual(ffThrow.length, 1);
  assert(ffThrow[0].includes('RPC ERROR: supabase rpc timeout'));
});

console.log(JSON.stringify({ base_mode: baseMode, pass, fail }));
process.exit(fail === 0 ? 0 : 1);
