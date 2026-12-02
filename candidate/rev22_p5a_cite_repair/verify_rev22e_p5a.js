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

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev22e_p5a.json'), 'utf8'));
const revert = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'revert_main_rev22e.json'), 'utf8'));
const candRaw = fs.readFileSync(path.join(OUT_DIR, 'wf_main_rev22e_candidate.json'), 'utf8');
const candMain = JSON.parse(candRaw);
const fixture = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'replay_data', 'rev22e_44407_fixture.json'), 'utf8'));

const baseMainPath = path.join(ROOT, manifest.base_main.path);
let baseMode = 'base_rev22b';
let baseMain;
if (!FORCE_REVERT && fs.existsSync(baseMainPath)) {
  baseMain = JSON.parse(fs.readFileSync(baseMainPath, 'utf8'));
} else {
  baseMode = 'revert_fallback';
  baseMain = JSON.parse(candRaw);
  const remSet = new Set(revert.remove_nodes);
  baseMain.nodes = baseMain.nodes.filter(n => !remSet.has(n.name));
  for (const rn of revert.restore_nodes) {
    baseMain.nodes.find(n => n.name === rn.name).parameters.jsCode = rn.jsCode;
  }
  for (const nm of revert.remove_nodes) delete baseMain.connections[nm];
  for (const [k, v] of Object.entries(revert.restore_connections)) baseMain.connections[k] = v;
}

const candLibCode = candMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const baseLibCode = baseMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const libParsed = libcore.splitLib(candLibCode);

function runCodeNode(jsCode, mocks) {
  const $ = name => {
    if (name === 'Shared Library') return { params: { jsCode: candLibCode } };
    const m = mocks[name];
    if (!m) return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    if (typeof m === 'function') return m();
    return {
      isExecuted: m.isExecuted !== false,
      first: () => ({ json: m.json !== undefined ? m.json : m }),
      all: () => (Array.isArray(m.all) ? m.all : [{ json: m.json !== undefined ? m.json : m }]),
    };
  };
  const ctx = vm.createContext({
    $,
    $input: { first: () => ({ json: mocks.$input || {} }), all: () => [{ json: mocks.$input || {} }] },
    console,
    Buffer,
    URL,
    URLSearchParams,
  });
  return vm.runInContext('(function(){\n' + jsCode + '\n})', ctx)();
}

test('T1: Manifest hashes, exact revert round-trip, graph integrity, Shared Library unchanged, Child 16/16 stubs', () => {
  const bc = canonMd5(baseMain);
  const cc = canonMd5(candMain);
  assert.strictEqual(bc.md5, manifest.base_main.canon_md5);
  assert.strictEqual(bc.bytes, manifest.base_main.canon_bytes);
  assert.strictEqual(cc.md5, manifest.main.canon_md5);
  assert.strictEqual(cc.bytes, manifest.main.canon_bytes);
  assert.strictEqual(candLibCode, baseLibCode);
  assert.strictEqual(libcore.libSha16(libParsed.lines), manifest.main.lib_sha16);

  // Verify exact 9 added nodes, HTTP fail-open config, and linear connections
  assert.strictEqual(manifest.main.added_nodes.length, 9);
  for (const n of [2, 3, 4]) {
    const http = candMain.nodes.find(x => x.name === 'D' + n + ' Cited Verses');
    assert(http, 'Missing D' + n + ' Cited Verses');
    assert.strictEqual(http.onError, 'continueRegularOutput');
    assert.strictEqual(http.alwaysOutputData, true);
    assert.strictEqual(http.credentials.httpHeaderAuth.id, 'uCS43YOAcWVctNfM');
    assert.strictEqual(candMain.connections['D' + n + ' Extract'].main[0][0].node, 'D' + n + ' Cite Scan');
    assert.strictEqual(candMain.connections['D' + n + ' Extract'].main[1][0].node, 'Failure Salvage');
    assert.strictEqual(candMain.connections['D' + n + ' Cite Scan'].main[0][0].node, 'D' + n + ' Cited Verses');
    assert.strictEqual(candMain.connections['D' + n + ' Cited Verses'].main[0][0].node, 'D' + n + ' Cite Compare');
    assert.strictEqual(candMain.connections['D' + n + ' Cite Compare'].main[0][0].node, 'D' + n + 'B Build');
  }

  // Exact revert round-trip
  const revWf = JSON.parse(candRaw);
  const remSet = new Set(revert.remove_nodes);
  revWf.nodes = revWf.nodes.filter(n => !remSet.has(n.name));
  for (const rn of revert.restore_nodes) {
    const nd = revWf.nodes.find(x => x.name === rn.name);
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.after_sha256);
    nd.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.before_sha256);
  }
  for (const nm of revert.remove_nodes) delete revWf.connections[nm];
  for (const [k, v] of Object.entries(revert.restore_connections)) revWf.connections[k] = v;
  const rc = canonMd5(revWf);
  assert.strictEqual(rc.md5, manifest.base_main.canon_md5);
  assert.strictEqual(rc.bytes, manifest.base_main.canon_bytes);

  // Live Child 16/16 stubs
  const childPath = path.join(ROOT, manifest.base_child.path);
  if (fs.existsSync(childPath)) {
    const childWf = JSON.parse(fs.readFileSync(childPath, 'utf8'));
    const childStubNodes = childWf.nodes.filter(n => n.type === 'n8n-nodes-base.code' && libcore.isStub(n.parameters.jsCode));
    assert.strictEqual(childStubNodes.length, 16);
    for (const sn of childStubNodes) {
      for (const k of libcore.stubKeys(sn.parameters.jsCode)) {
        const entry = libParsed.map[k];
        const rebuilt = libcore.rebuild(libParsed.lines, entry);
        assert.strictEqual(rebuilt.length, entry.n);
        assert.strictEqual(libcore.compileStubSource(rebuilt, k), null);
      }
    }
  }
});

test('T2: Guardrail hygiene & Rulings 382/383 neutrality (challenger builders untouched)', () => {
  for (const nm of ['C1B Build', 'C2B Build', 'C3B Build', 'C4B Build', 'C1 Build', 'C2 Build', 'C3 Build', 'C4 Build']) {
    const bn = baseMain.nodes.find(x => x.name === nm);
    const cn = candMain.nodes.find(x => x.name === nm);
    if (bn && cn) assert.strictEqual(cn.parameters.jsCode, bn.parameters.jsCode, nm + ' modified');
  }
  for (const nm of manifest.main.added_nodes) {
    const nd = candMain.nodes.find(x => x.name === nm);
    if (nd.type !== 'n8n-nodes-base.code') continue;
    const s = nd.parameters.jsCode;
    assert.strictEqual((s.match(/\u2014/g) || []).length, 0, 'Raw em dash in ' + nm);
    assert.strictEqual((s.match(/\r/g) || []).length, 0, 'CR in ' + nm);
    assert.strictEqual((s.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length, 0);
  }
});

test('T3: Run 44407 CR2 end-to-end VM replay (Matthew 17:5 misquote triggers single D2B repair)', () => {
  const scanCode = candMain.nodes.find(x => x.name === 'D2 Cite Scan').parameters.jsCode;
  const cmpCode = candMain.nodes.find(x => x.name === 'D2 Cite Compare').parameters.jsCode;
  const d2bCode = candMain.nodes.find(x => x.name === 'D2B Build').parameters.jsCode;

  const baseMocks = {
    'Init Seats': { run_token: 'ODV1-44407-hcahj4wp', defender: { profile: 'oracle' } },
    'D2 Extract': { run_token: 'ODV1-44407-hcahj4wp', raw: fixture.cr2_raw, msg_id: 'msg_test_1' },
    'C1B Extract': { raw: fixture.dr1_raw },
    'D2 Build': { call: { fam: 'openai', model: 'test', body: { messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'R2' }] } } },
    'D2 Verse Sheet': { all: [] },
    'D2 Cited Verses': { all: fixture.kjv_rows.map(r => ({ json: r })) },
  };

  const scanOut = runCodeNode(scanCode, baseMocks)[0].json;
  assert.strictEqual(scanOut.skip, false);
  assert(scanOut.items.some(i => i.ref === 'Matthew 17:5'), 'Matthew 17:5 not scanned from CR2');
  assert(scanOut.url_cited.includes('Matthew'), 'url_cited missing Matthew');

  const cmpOut = runCodeNode(cmpCode, { ...baseMocks, 'D2 Cite Scan': scanOut })[0].json;
  assert.strictEqual(cmpOut.read_ok, true);
  assert.strictEqual(cmpOut.flagged.length, 1, 'Expected exactly 1 flagged misquote (Matthew 17:5), got ' + cmpOut.flagged.length);
  assert.strictEqual(cmpOut.flagged[0].ref, 'Matthew 17:5');
  assert(cmpOut.flagged[0].score >= 0.75);
  assert(cmpOut.note.includes('VERSE WORDING CHECK') && cmpOut.note.includes('which said'));

  const d2bOut = runCodeNode(d2bCode, { ...baseMocks, 'D2 Cite Compare': cmpOut })[0].json;
  assert.strictEqual(d2bOut.resend, true, 'D2B Build must trigger single repair on Matthew 17:5');
  assert(d2bOut.why.includes('1 misquoted verse(s)'));
  assert(d2bOut.note.includes('VERSE WORDING CHECK'));
  assert.strictEqual(d2bOut.cite_check.flagged.length, 1);
  assert.strictEqual(d2bOut.call.body.messages[d2bOut.call.body.messages.length - 1].role, 'user');
});

test('T4: Zero-cost clean round control (fixed Matthew 17:5 -> 0 flagged -> resend: false)', () => {
  const scanCode = candMain.nodes.find(x => x.name === 'D2 Cite Scan').parameters.jsCode;
  const cmpCode = candMain.nodes.find(x => x.name === 'D2 Cite Compare').parameters.jsCode;
  const d2bCode = candMain.nodes.find(x => x.name === 'D2B Build').parameters.jsCode;

  const fixedCr2 = fixture.cr2_raw.replace('voice out of the cloud, saying, This is my beloved Son', 'voice out of the cloud, which said, This is my beloved Son');
  const mocks = {
    'Init Seats': { run_token: 'ODV1-44407-hcahj4wp', defender: { profile: 'oracle' } },
    'D2 Extract': { run_token: 'ODV1-44407-hcahj4wp', raw: fixedCr2 },
    'C1B Extract': { raw: fixture.dr1_raw },
    'D2 Build': { call: { fam: 'openai', model: 'test', body: { messages: [{ role: 'system', content: 'SYS' }] } } },
    'D2 Verse Sheet': { all: [] },
    'D2 Cited Verses': { all: fixture.kjv_rows.map(r => ({ json: r })) },
  };
  const scanOut = runCodeNode(scanCode, mocks)[0].json;
  const cmpOut = runCodeNode(cmpCode, { ...mocks, 'D2 Cite Scan': scanOut })[0].json;
  assert.strictEqual(cmpOut.flagged.length, 0, 'Clean CR2 must flag 0 verses');
  assert.strictEqual(cmpOut.note, '');
  // On clean minimal round with no BAR/LAY hits, D2B Build returns resend: false ($0.00 cost)
  const cleanShortMocks = {
    ...mocks,
    'D2 Extract': { run_token: 'ODV1-44407-hcahj4wp', raw: '[L1] Matthew 17:5 "While he yet spake, behold, a bright cloud overshadowed them: and behold a voice out of the cloud, which said, This is my beloved Son, in whom I am well pleased; hear ye him."' },
  };
  const s2 = runCodeNode(scanCode, cleanShortMocks)[0].json;
  const c2 = runCodeNode(cmpCode, { ...cleanShortMocks, 'D2 Cite Scan': s2 })[0].json;
  const b2 = runCodeNode(d2bCode, { ...cleanShortMocks, 'D2 Cite Compare': c2 })[0].json;
  assert.strictEqual(b2.resend, false, 'Clean round must not trigger resend');
  assert(b2.cite_check && b2.cite_check.scanned === 1 && b2.cite_check.read_ok === true && b2.cite_check.flagged === 0 && b2.cite_check.skip === false, 'WALL-13771 Part B pass-record cite_check missing or wrong');

  // Verify Build Save Body P5a record-only audit line in review_notes
  const bsbCode = candMain.nodes.find(x => x.name === 'Build Save Body').parameters.jsCode;
  const p5aLine = bsbCode.split('\n').find(l => l.includes('AUDIT: P5a CITE REPAIR (record-only)'));
  assert(p5aLine, 'P5a audit line missing from Build Save Body');
  const FF = [];
  const mockDollar = nm => {
    if (nm === 'D2B Build') return { isExecuted: true, first: () => ({ json: { resend: false, cite_check: b2.cite_check } }) };
    if (nm === 'D3B Build') return { isExecuted: true, first: () => ({ json: { resend: true, cite_check: { scanned: 10, read_ok: true, flagged: [{}], skip: false } } }) };
    if (nm === 'D4B Build') return { isExecuted: true, first: () => ({ json: { resend: false, cite_check: { scanned: 0, read_ok: true, flagged: 0, skip: true } } }) };
    return { isExecuted: false };
  };
  new Function('$', 'FF', p5aLine)(mockDollar, FF);
  assert.strictEqual(
    FF[0],
    '[AUDIT: P5a CITE REPAIR (record-only) -- D2: scanned=1 read_ok=true flagged=0 (pass); D3: scanned=10 read_ok=true flagged=1 (repaired); D4: skip (pass)]'
  );
});

test('T5: Strict gating, fail-open, paraphrase filter, and D3/D4 wiring controls', () => {
  const misquote = '[L1] Matthew 17:5 "While he yet spake, behold, a bright cloud overshadowed them: and behold a voice out of the cloud, saying, This is my beloved Son, in whom I am well pleased; hear ye him."';
  const paraphrase = '[L1] Matthew 17:5 "A bright cloud came over them and God spoke from heaven to listen to his son."';

  // 1. Non-oracle defender -> skip: true
  const sSch = runCodeNode(candMain.nodes.find(x => x.name === 'D2 Cite Scan').parameters.jsCode, {
    'Init Seats': { defender: { profile: 'scholar' } },
    'D2 Extract': { raw: misquote },
  })[0].json;
  assert.strictEqual(sSch.skip, true);
  assert(sSch.url_cited.endsWith('&id=eq.-1'));

  // 2. Truncated round -> skip: true
  const sTr = runCodeNode(candMain.nodes.find(x => x.name === 'D2 Cite Scan').parameters.jsCode, {
    'Init Seats': { defender: { profile: 'oracle' } },
    'D2 Extract': { raw: misquote + '\n[TRUNCATED: max_tokens]' },
  })[0].json;
  assert.strictEqual(sTr.skip, true);

  // 3. Transient KJV DB error (0 rows) -> fail-open (flagged: [], read_ok: false)
  const sOk = runCodeNode(candMain.nodes.find(x => x.name === 'D2 Cite Scan').parameters.jsCode, {
    'Init Seats': { defender: { profile: 'oracle' } },
    'D2 Extract': { raw: misquote },
  })[0].json;
  const cFailOpen = runCodeNode(candMain.nodes.find(x => x.name === 'D2 Cite Compare').parameters.jsCode, {
    'D2 Cite Scan': sOk,
    'D2 Verse Sheet': { all: [] },
    'D2 Cited Verses': { all: [] },
  })[0].json;
  assert.strictEqual(cFailOpen.read_ok, false);
  assert.strictEqual(cFailOpen.flagged.length, 0);

  // 4. Paraphrase (score < 0.75) -> NOT flagged
  const sPara = runCodeNode(candMain.nodes.find(x => x.name === 'D2 Cite Scan').parameters.jsCode, {
    'Init Seats': { defender: { profile: 'oracle' } },
    'D2 Extract': { raw: paraphrase },
  })[0].json;
  const cPara = runCodeNode(candMain.nodes.find(x => x.name === 'D2 Cite Compare').parameters.jsCode, {
    'D2 Cite Scan': sPara,
    'D2 Verse Sheet': { all: [] },
    'D2 Cited Verses': { all: fixture.kjv_rows.map(r => ({ json: r })) },
  })[0].json;
  assert.strictEqual(cPara.flagged.length, 0, 'Paraphrase must not be flagged');

  // 5. D3 and D4 wiring end-to-end
  for (const n of [3, 4]) {
    const mocks = {
      'Init Seats': { run_token: 'ODV1-TEST', defender: { profile: 'oracle' }, ply_resend: false },
      ['D' + n + ' Extract']: { run_token: 'ODV1-TEST', raw: misquote },
      ['D' + n + ' Build']: { call: { fam: 'openai', model: 'test', body: { messages: [{ role: 'system', content: 'SYS' }] } } },
      ['D' + n + ' Verse Sheet']: { all: [] },
      ['D' + n + ' Cited Verses']: { all: fixture.kjv_rows.map(r => ({ json: r })) },
    };
    const s = runCodeNode(candMain.nodes.find(x => x.name === 'D' + n + ' Cite Scan').parameters.jsCode, mocks)[0].json;
    const c = runCodeNode(candMain.nodes.find(x => x.name === 'D' + n + ' Cite Compare').parameters.jsCode, { ...mocks, ['D' + n + ' Cite Scan']: s })[0].json;
    assert.strictEqual(c.flagged.length, 1, 'D' + n + ' failed to flag Matthew 17:5');
    const b = runCodeNode(candMain.nodes.find(x => x.name === 'D' + n + 'B Build').parameters.jsCode, { ...mocks, ['D' + n + ' Cite Compare']: c })[0].json;
    assert.strictEqual(b.resend, true, 'D' + n + 'B Build failed to trigger resend');
    assert(b.why.includes('1 misquoted verse(s)'));
  }
});

console.log(JSON.stringify({ base_mode: baseMode, pass, fail }));
process.exit(fail === 0 ? 0 : 1);
