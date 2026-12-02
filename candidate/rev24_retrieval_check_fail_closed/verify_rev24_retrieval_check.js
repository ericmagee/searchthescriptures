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

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev24_retrieval_check.json'), 'utf8'));
const patch = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'patch_rev24_main.json'), 'utf8'));
const revert = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'revert_main_rev24.json'), 'utf8'));
const candRaw = fs.readFileSync(path.join(OUT_DIR, 'wf_main_rev24_candidate.json'), 'utf8');
const candMain = JSON.parse(candRaw);

const baseMainPath = path.join(ROOT, manifest.base_main.path);
let baseMode = 'live_632aa414';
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
const rcCandCode = candMain.nodes.find(n => n.name === 'Retrieval Check').parameters.jsCode;
const rcBaseCode = baseMain.nodes.find(n => n.name === 'Retrieval Check').parameters.jsCode;
const initCandCode = candMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;

function runRetrievalCheck(code, items, defProfile, chProfile) {
  const $ = name => {
    if (name === 'Init Seats') {
      return {
        isExecuted: true,
        first: () => ({
          json: {
            run_token: 'ODV1-REV24-TEST',
            defender: { profile: defProfile, engine: 'def' },
            challenger: { profile: chProfile, engine: 'ch' },
          },
        }),
      };
    }
    return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
  };
  const $input = {
    all: () => items.map(x => ({ json: x })),
  };
  const ctx = vm.createContext({ $, $input, console });
  const res = vm.runInContext('(function(){\n' + code + '\n})', ctx)();
  return JSON.parse(JSON.stringify(res[0].json));
}

function runInit(code, rcItems, defProfile, chProfile) {
  const customData = new Map();
  const $ = name => {
    if (name === 'Shared Library') return { params: { jsCode: candLibCode } };
    if (name === 'Init Seats') {
      return {
        isExecuted: true,
        first: () => ({
          json: {
            run_token: 'ODV1-REV24-TEST',
            topic: 'Did Christ have a biological father?',
            dpos: 'the affirmative',
            cpos: 'the opposing',
            sd: '2026-12-02',
            defender: { profile: defProfile, engine: 'def' },
            challenger: { profile: chProfile, engine: 'ch' },
          },
        }),
      };
    }
    if (name === 'Resolve Seats') return { isExecuted: true, first: () => ({ json: { gt: '', tt: '', gl: 0 } }) };
    if (name === 'Retrieve Held Conclusions') {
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
  return JSON.parse(JSON.stringify(vm.runInContext('(function(){\n' + code + '\n})', ctx)()[0].json));
}

test('T1: Manifest hashes, ONLY 1 node changed (Retrieval Check), exact revert round-trip, Shared Library unchanged, Child 16/16 stubs', () => {
  const bc = canonMd5(baseMain);
  const cc = canonMd5(candMain);
  assert.strictEqual(bc.md5, manifest.base_main.canon_md5);
  assert.strictEqual(bc.bytes, manifest.base_main.canon_bytes);
  assert.strictEqual(cc.md5, manifest.main.canon_md5);
  assert.strictEqual(cc.bytes, manifest.main.canon_bytes);
  assert.strictEqual(candLibCode, baseLibCode);
  assert.strictEqual(libcore.libSha16(libParsed.lines), manifest.main.lib_sha16);
  assert.deepStrictEqual(candMain.connections, baseMain.connections);
  assert.deepStrictEqual(candMain.settings, baseMain.settings);

  const diffs = [];
  for (const cn of candMain.nodes) {
    const bn = baseMain.nodes.find(x => x.name === cn.name);
    if (JSON.stringify(cn) !== JSON.stringify(bn)) diffs.push(cn.name);
  }
  assert.deepStrictEqual(diffs, ['Retrieval Check']);

  const rcNode = candMain.nodes.find(n => n.name === 'Retrieval Check');
  assert.strictEqual(rcNode.id, '72ef2038-c202-44c6-9509-e54f3d11e588');
  assert.strictEqual(rcNode.onError, undefined);

  // Verify exact revert round-trip
  const revWf = JSON.parse(candRaw);
  for (const rn of revert.nodes) {
    const nd = revWf.nodes.find(x => x.name === rn.name);
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.after_sha256);
    nd.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.before_sha256);
  }
  assert.strictEqual(canonMd5(revWf).md5, manifest.base_main.canon_md5);
  assert.strictEqual(canonMd5(revWf).bytes, manifest.base_main.canon_bytes);

  // Guardrails
  const added = patch.ops.map(op => op.replacement).join('\n');
  assert.strictEqual((added.match(/\u2014/g) || []).length, 0);
  assert.strictEqual((added.match(/\r/g) || []).length, 0);
  assert.strictEqual((added.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length, 0);
  assert.strictEqual((added.match(/\b(claude-|gpt-|gemini-|grok-|deepseek-|qwen|xiaomi\/|anthropic\/|openai\/|google\/)\b/gi) || []).length, 0);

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

test('T2: Case 1 (Oracle + {error:{message:"timeout"}}) -> throws fail-closed on both defender-oracle and challenger-oracle', () => {
  assert.throws(
    () => runRetrievalCheck(rcCandCode, [{ error: { message: 'timeout' } }], 'oracle', 'plain'),
    /ORACLE_DEBATE_V1: held-conclusion retrieval \(debate_arsenal\) failed.*timeout.*run_token=ODV1-REV24-TEST/
  );
  assert.throws(
    () => runRetrievalCheck(rcCandCode, [{ error: { message: 'timeout' } }], 'plain', 'oracle'),
    /ORACLE_DEBATE_V1: held-conclusion retrieval \(debate_arsenal\) failed.*timeout.*run_token=ODV1-REV24-TEST/
  );
});

test('T3: Case 2 (Oracle + PostgREST {code:"57014", message:"canceling statement due to statement timeout", details:null, hint:null}) -> base silently passes, candidate throws fail-closed', () => {
  const pgErr = [{ code: '57014', message: 'canceling statement due to statement timeout', details: null, hint: null }];
  // Prove the Rev 23 blind spot on the base code
  const baseOut = runRetrievalCheck(rcBaseCode, pgErr, 'oracle', 'plain');
  assert.strictEqual(baseOut.retrieval_error, null);
  assert.strictEqual(baseOut.rows, 0);

  // Candidate fails closed with code + message
  assert.throws(
    () => runRetrievalCheck(rcCandCode, pgErr, 'oracle', 'plain'),
    /ORACLE_DEBATE_V1: held-conclusion retrieval \(debate_arsenal\) failed.*57014: canceling statement due to statement timeout.*run_token=ODV1-REV24-TEST/
  );
});

test('T4: Case 3 (Oracle + {code:"PGRST202"} without message) & edge cases ({error:""}, {error:0}) -> throws cleanly with zero TypeError', () => {
  assert.throws(
    () => runRetrievalCheck(rcCandCode, [{ code: 'PGRST202' }], 'oracle', 'plain'),
    err => {
      assert(!(err instanceof TypeError), 'Must not throw TypeError');
      assert(err.message.includes('ORACLE_DEBATE_V1: held-conclusion retrieval'));
      assert(err.message.includes('PGRST202'));
      return true;
    }
  );
  assert.throws(
    () => runRetrievalCheck(rcCandCode, [{ error: '' }], 'oracle', 'plain'),
    err => {
      assert(!(err instanceof TypeError), 'Must not throw TypeError on empty error string');
      assert(err.message.includes('ORACLE_DEBATE_V1: held-conclusion retrieval'));
      assert(err.message.includes('empty error'));
      return true;
    }
  );
  assert.throws(
    () => runRetrievalCheck(rcCandCode, [{ error: 0 }], 'oracle', 'plain'),
    err => {
      assert(!(err instanceof TypeError), 'Must not throw TypeError on error: 0');
      assert(err.message.includes('ORACLE_DEBATE_V1: held-conclusion retrieval'));
      assert(err.message.includes(' 0 '));
      return true;
    }
  );
});

test('T5: Case 4 (Oracle + [{}], alwaysOutputData 0-row result) -> passes cleanly with retrieval_error:null, rows:0', () => {
  const out = runRetrievalCheck(rcCandCode, [{}], 'oracle', 'plain');
  assert.deepStrictEqual(out, { run_token: 'ODV1-REV24-TEST', retrieval_error: null, rows: 0 });
});

test('T6: Case 5 (plain/plain + PostgREST {code, message}) -> passes Retrieval Check with non-null retrieval_error and feeds Init with Guards rc_rpc_error', () => {
  const pgErr = [{ code: '57014', message: 'canceling statement due to statement timeout', details: null, hint: null }];
  const rcOut = runRetrievalCheck(rcCandCode, pgErr, 'plain', 'plain');
  assert.deepStrictEqual(rcOut, {
    run_token: 'ODV1-REV24-TEST',
    retrieval_error: '57014: canceling statement due to statement timeout',
    rows: 0,
  });
  const igOut = runInit(initCandCode, pgErr, 'plain', 'plain');
  assert.strictEqual(igOut.rc_count, 0);
  assert.strictEqual(igOut.rc_raw_count, 0);
  assert.strictEqual(igOut.rc_rpc_error, 'canceling statement due to statement timeout');
});

test('T7: Case 6 (Oracle + valid rows [{id:1, ...}]) -> passes cleanly with retrieval_error:null, rows:1', () => {
  const validRows = [
    { id: 1, kind: 'SIGHT', status: 'SIGHT/ESTABLISHED', layer: 'L1', passage_anchor: 'Romans 1:3', conclusion_text: 'Seed of David.' },
  ];
  const out = runRetrievalCheck(rcCandCode, validRows, 'oracle', 'plain');
  assert.deepStrictEqual(out, { run_token: 'ODV1-REV24-TEST', retrieval_error: null, rows: 1 });
});

console.log(JSON.stringify({ base_mode: baseMode, pass, fail }));
process.exit(fail === 0 ? 0 : 1);
