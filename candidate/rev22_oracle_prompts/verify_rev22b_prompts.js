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

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev22b_oracle_prompts.json'), 'utf8'));
const patch = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'patch_rev22b_main.json'), 'utf8'));
const revert = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'revert_main_rev22b.json'), 'utf8'));
const candRaw = fs.readFileSync(path.join(OUT_DIR, 'wf_main_rev22b_candidate.json'), 'utf8');
const candMain = JSON.parse(candRaw);
const fixture = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'replay_data', 'rev22b_44407_fixture.json'), 'utf8'));

// Load baseMain from Rev 21 candidate if present (and not --force-revert-fallback), else reconstruct from revert_main_rev22b.json
const baseMainPath = path.join(ROOT, manifest.base_main.path);
let baseMode = 'base_rev21';
let baseMain;
if (!FORCE_REVERT && fs.existsSync(baseMainPath)) {
  baseMain = JSON.parse(fs.readFileSync(baseMainPath, 'utf8'));
} else {
  baseMode = 'revert_fallback';
  baseMain = JSON.parse(candRaw);
  for (const rn of revert.nodes) {
    const n = baseMain.nodes.find(x => x.name === rn.name);
    assert(n, 'Revert node missing: ' + rn.name);
    n.parameters.jsCode = rn.jsCode;
  }
}

const TOUCHED = ['Init with Guards', 'D3 Build', 'D4 Build', 'Build Save Body'];
const candLibCode = candMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const baseLibCode = baseMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const libParsed = libcore.splitLib(candLibCode);
const REFP = new Function(libcore.rebuild(libParsed.lines, libParsed.map['REFP']) + '\nreturn REFP;')();

// Helper to run an n8n Code node in Node VM
function runCodeNode(jsCode, mocks) {
  const customData = new Map();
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
    $execution: { customData: { set: (k, v) => customData.set(k, v), get: k => customData.get(k) } },
    console,
    Buffer,
    URL,
    URLSearchParams,
  });
  const fn = vm.runInContext('(function(){\n' + jsCode + '\n})', ctx);
  return fn();
}

test('T1: Manifest hashes, exact revert round-trip, Shared Library unchanged, Child 16/16 stubs', () => {
  const bc = canonMd5(baseMain);
  const cc = canonMd5(candMain);
  assert.strictEqual(bc.md5, manifest.base_main.canon_md5, 'base canon_md5 mismatch');
  assert.strictEqual(bc.bytes, manifest.base_main.canon_bytes, 'base canon_bytes mismatch');
  assert.strictEqual(cc.md5, manifest.main.canon_md5, 'cand canon_md5 mismatch');
  assert.strictEqual(cc.bytes, manifest.main.canon_bytes, 'cand canon_bytes mismatch');
  assert.strictEqual(candLibCode, baseLibCode, 'Shared Library must be byte-identical');
  assert.strictEqual(libcore.libSha16(libParsed.lines), manifest.main.lib_sha16, 'lib_sha16 mismatch');

  // Verify revert round-trip
  const revWf = JSON.parse(candRaw);
  for (const rn of revert.nodes) {
    const n = revWf.nodes.find(x => x.name === rn.name);
    assert.strictEqual(sha256hex(n.parameters.jsCode), rn.after_sha256, 'after_sha256 mismatch on ' + rn.name);
    n.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(n.parameters.jsCode), rn.before_sha256, 'before_sha256 mismatch on ' + rn.name);
  }
  const rc = canonMd5(revWf);
  assert.strictEqual(rc.md5, manifest.base_main.canon_md5, 'revert canon_md5 mismatch');
  assert.strictEqual(rc.bytes, manifest.base_main.canon_bytes, 'revert canon_bytes mismatch');
  assert.deepStrictEqual(candMain.connections, baseMain.connections, 'connections changed unexpectedly');

  // Verify ONLY the 4 targeted nodes changed
  const diffNodes = [];
  for (const cn of candMain.nodes) {
    const bn = baseMain.nodes.find(x => x.name === cn.name);
    assert(bn, 'New node added: ' + cn.name);
    if (JSON.stringify(cn) !== JSON.stringify(bn)) diffNodes.push(cn.name);
  }
  assert.deepStrictEqual(diffNodes.sort(), [...TOUCHED].sort(), 'Unexpected modified nodes: ' + diffNodes.join(', '));

  // Verify live Child 16/16 stubs if snapshot present
  const childPath = path.join(ROOT, manifest.base_child.path);
  if (fs.existsSync(childPath)) {
    const childWf = JSON.parse(fs.readFileSync(childPath, 'utf8'));
    const childStubNodes = childWf.nodes.filter(n => n.type === 'n8n-nodes-base.code' && libcore.isStub(n.parameters.jsCode));
    assert.strictEqual(childStubNodes.length, 16, 'Expected 16 Child stubs, got ' + childStubNodes.length);
    for (const sn of childStubNodes) {
      const keys = libcore.stubKeys(sn.parameters.jsCode);
      assert(keys.length > 0, 'Empty stub keys on Child node ' + sn.name);
      for (const k of keys) {
        const entry = libParsed.map[k];
        assert(entry, 'Missing MAP entry for Child stub ' + k);
        const rebuilt = libcore.rebuild(libParsed.lines, entry);
        assert.strictEqual(rebuilt.length, entry.n, 'Child stub length mismatch for ' + k);
        const chk = libcore.compileStubSource(rebuilt, k);
        assert.strictEqual(chk, null, 'Child stub compile failed for ' + k + ': ' + chk);
      }
    }
  }
});

test('T2: 100% Topic-Neutrality & Guardrail Hygiene on all added lines', () => {
  const added = patch.ops.map(op => op.replacement.replace(op.target, '')).join('\n');
  assert.strictEqual((added.match(/\u2014/g) || []).length, 0, 'Raw em dash found');
  assert.strictEqual((added.match(/\r/g) || []).length, 0, 'CR found');
  assert.strictEqual((added.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length, 0, '04.0 key found');
  assert.strictEqual((added.match(/\b(claude-|gpt-|gemini-|grok-|deepseek-|qwen|xiaomi\/|anthropic\/|openai\/|google\/)\b/gi) || []).length, 0, 'S3 model literal found');
  assert.strictEqual((added.match(/\b(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)\s+\d+:\d+/gi) || []).length, 0, 'Hard-coded Bible verse found');
  assert.strictEqual((added.match(/\b[GH]\d{2,5}\b/g) || []).length, 0, 'Hard-coded Strongs number found');
  assert.strictEqual((added.match(/\b(Joseph|Mary|David|espousal|virgin|almah|parthenos|DG-\d+)\b/gi) || []).length, 0, 'Topic-specific term found');
});

test('T3: Init with Guards VM execution (P1b, P1c, P3, P5b + Rulings 382/383 + DG-8 full injection)', () => {
  const baseInitCode = baseMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;
  const candInitCode = candMain.nodes.find(n => n.name === 'Init with Guards').parameters.jsCode;
  const dg8Snippet = 'DG-8 [CRITICAL] Biological Father: ... it is never the union, whose word is "knew" (Matt 1:25).';

  const makeMocks = (defProfile, chProfile, gtText) => ({
    'Init Seats': {
      run_token: 'ODV1-TEST-R22B',
      topic: 'Sample Debate Topic',
      dpos: 'the affirmative position',
      cpos: 'the opposing position',
      sd: '2026-12-02',
      defender: { profile: defProfile, engine: 'def' },
      challenger: { profile: chProfile, engine: 'ch' },
    },
    'Resolve Seats': { gt: gtText, tt: '', gl: gtText ? 54 : 0 },
    'Retrieve Held Conclusions': { all: [] },
  });

  // Case A: Oracle Defender vs Scholar Challenger (standard debate)
  const mA = makeMocks('oracle', 'scholar', '\n\nACTIVE DRIFT GUARDS:\n' + dg8Snippet);
  const bA = runCodeNode(baseInitCode, mA)[0].json;
  const cA = runCodeNode(candInitCode, mA)[0].json;
  assert(cA.dsys.includes('INLINE [L4] FOOTING.'), 'Missing P1b in Oracle dsys');
  assert(cA.dsys.includes('rows from at least two lower layer kinds ([L1], [L2], or [L3])'), 'Missing WALL-13742 FIX 1 sentence 1 in P1b');
  assert(cA.dsys.includes('without exhibiting rows of those two kinds right there.'), 'Missing WALL-13742 FIX 1 sentence 2 in P1b');
  assert(cA.dsys.includes('GUARD-PROTECTED LEXICAL DISTINCTIONS. Never state, grant, concede, or adopt a lexical sense that a served drift guard excludes. State the distinction the guard draws and quote its verses.'), 'Missing WALL-13742 FIX 2 in P1c');
  assert(cA.dsys.includes('SELF-CONTAINED LINK FOOTING.'), 'Missing P3 in Oracle dsys');
  assert(cA.dsys.includes('VERBATIM VERSE CARRY-FORWARD.'), 'Missing P5b in Oracle dsys');
  assert(cA.dsys.includes('copy it from the verse sheet word for word'), 'Missing WALL-13742 Note 4 in P5b');
  assert(cA.dsys.includes('it is never the union, whose word is "knew" (Matt 1:25).'), 'DG-8 full text missing from Oracle dsys');
  assert.strictEqual(cA.csys, bA.csys, 'Rulings 382/383 violation: Scholar csys changed');
  assert(!cA.csys.includes('INLINE [L4] FOOTING.'), 'P1b leaked into csys');

  // Case B: Scholar Defender vs Oracle Challenger (neutrality check)
  const mB = makeMocks('scholar', 'oracle', '\n\nACTIVE DRIFT GUARDS:\n' + dg8Snippet);
  const bB = runCodeNode(baseInitCode, mB)[0].json;
  const cB = runCodeNode(candInitCode, mB)[0].json;
  assert.strictEqual(cB.dsys, bB.dsys, 'Scholar defender dsys must be unchanged');
  assert.strictEqual(cB.csys, bB.csys, 'Challenger csys must be unchanged');

  // Case C: Oracle Defender with empty R.gt
  const mC = makeMocks('oracle', 'scholar', '');
  const cC = runCodeNode(candInitCode, mC)[0].json;
  assert(cC.dsys.includes('INLINE [L4] FOOTING.') && cC.dsys.includes('VERBATIM VERSE CARRY-FORWARD.'), 'Rules missing when R.gt is empty');
});

test('T4: D3 Build & D4 Build VM execution (P6a Oracle-only gating + C3/C4 unchanged)', () => {
  const baseD3 = baseMain.nodes.find(n => n.name === 'D3 Build').parameters.jsCode;
  const candD3 = candMain.nodes.find(n => n.name === 'D3 Build').parameters.jsCode;
  const baseD4 = baseMain.nodes.find(n => n.name === 'D4 Build').parameters.jsCode;
  const candD4 = candMain.nodes.find(n => n.name === 'D4 Build').parameters.jsCode;

  const mkD3D4Mocks = defProfile => ({
    'Init Seats': {
      run_token: 'ODV1-TEST-R22B',
      dpos: 'the affirmative position',
      defender: { profile: defProfile, engine: 'def' },
      challenger: { profile: 'scholar', engine: 'ch' },
    },
    'Init with Guards': { topic: 'Sample Topic', dsys: 'SYS_ORACLE_WITH_DG8' },
    'Resolve Seats': { defender: { fam: 'openai', model: 'test-model', tok: 16000 } },
    'D1 Extract': { raw: 'DECLARED CHAIN\n1. Link one.\n2. Link two.\n3. Link three.' },
    'C1B Extract': { raw: 'Challenger R1.' },
    'D2B Extract': { raw: 'Defender R2.' },
    'C2B Extract': { raw: 'Challenger R2.\n\nUNSUPPORTED-L4 PREMISES\n1. LINK 1: Sample premise.\nPRESSED WITH: none', sheet_req: [], sheet_off_url: [] },
    'D3B Extract': { raw: 'LINK 1: SUPPORTED.' },
    'C3B Extract': { raw: 'LINK 1: SUPPORTED.', sheet_req: [], sheet_off_url: [] },
    'D2 Build': { call: { body: { messages: [{ role: 'user', content: 'R2 prompt' }] } } },
    'D3 Build': { call: { body: { messages: [{ role: 'user', content: 'R3 prompt' }] } } },
    'D3 Verse Sheet': { all: [] },
    'D3 Words Sheet': { all: [] },
    'D3 Lexicon Sheet': { all: [] },
    'D4 Verse Sheet': { all: [] },
    'D4 Words Sheet': { all: [] },
    'D4 Lexicon Sheet': { all: [] },
  });

  // Oracle defender gets P6a in both D3 Build and D4 Build
  const cD3Oracle = runCodeNode(candD3, mkD3D4Mocks('oracle'))[0].json;
  const cD4Oracle = runCodeNode(candD4, mkD3D4Mocks('oracle'))[0].json;
  const d3User = cD3Oracle.call.body.messages[cD3Oracle.call.body.messages.length - 1].content;
  const d4User = cD4Oracle.call.body.messages[cD4Oracle.call.body.messages.length - 1].content;
  assert(d3User.includes('REPEATED-PRESS FRESHNESS.'), 'P6a missing in D3 Build for Oracle');
  assert(d4User.includes('REPEATED-PRESS FRESHNESS.'), 'P6a missing in D4 Build for Oracle');
  assert.strictEqual(cD3Oracle.call.body.messages[0].content, 'SYS_ORACLE_WITH_DG8', 'D3 system prompt mismatch');
  assert.strictEqual(cD4Oracle.call.body.messages[0].content, 'SYS_ORACLE_WITH_DG8', 'D4 system prompt mismatch');

  // Scholar defender does NOT get P6a (byte-identical to Base)
  const bD3Sch = runCodeNode(baseD3, mkD3D4Mocks('scholar'))[0].json;
  const cD3Sch = runCodeNode(candD3, mkD3D4Mocks('scholar'))[0].json;
  const bD4Sch = runCodeNode(baseD4, mkD3D4Mocks('scholar'))[0].json;
  const cD4Sch = runCodeNode(candD4, mkD3D4Mocks('scholar'))[0].json;
  assert.strictEqual(JSON.stringify(cD3Sch), JSON.stringify(bD3Sch), 'D3 Build changed for non-oracle defender');
  assert.strictEqual(JSON.stringify(cD4Sch), JSON.stringify(bD4Sch), 'D4 Build changed for non-oracle defender');

  // Challenger builders C3 Build / C4 Build untouched
  for (const cname of ['C1 Build', 'C2 Build', 'C3 Build', 'C4 Build']) {
    const bn = baseMain.nodes.find(x => x.name === cname);
    const cn = candMain.nodes.find(x => x.name === cname);
    if (bn && cn) assert.strictEqual(cn.parameters.jsCode, bn.parameters.jsCode, cname + ' unexpectedly modified');
  }
});

test('T5: Build Save Body P6b deterministic new-verse telemetry on Run 44407 fixture + edge controls', () => {
  const bsbCand = candMain.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
  const bsbBase = baseMain.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;

  // Extract the exact P6b line from Build Save Body and execute it against live REFP
  const p6bLine = bsbCand.split('\n').find(l => l.includes('AUDIT: DEFENDER NEW VERSES (P6b, record-only)'));
  assert(p6bLine, 'P6b line not found in Build Save Body');

  const runP6b = d => {
    const FF = [];
    const fn = new Function('REFP', 'd', 'FF', p6bLine + '\nreturn { p6b: __P6B, FF };');
    return fn(REFP, d, FF);
  };

  // Replay Run 44407 defender rounds
  const r44407 = runP6b({
    cr1: fixture.rounds.R1,
    cr2: fixture.rounds.R2,
    cr3: fixture.rounds.R3,
    cr4: fixture.rounds.R4,
  });
  assert.strictEqual(r44407.p6b.rounds.R1.new_count, 65);
  assert.strictEqual(r44407.p6b.rounds.R1.total_count, 65);
  assert.strictEqual(r44407.p6b.rounds.R2.new_count, 9);
  assert.strictEqual(r44407.p6b.rounds.R2.total_count, 42);
  assert.strictEqual(r44407.p6b.rounds.R3.new_count, 6);
  assert.strictEqual(r44407.p6b.rounds.R3.total_count, 50);
  assert.strictEqual(r44407.p6b.rounds.R4.new_count, 0);
  assert.strictEqual(r44407.p6b.rounds.R4.total_count, 50);
  assert.strictEqual(r44407.p6b.unique_total, 80);
  assert.strictEqual(
    r44407.FF[0],
    '[AUDIT: DEFENDER NEW VERSES (P6b, record-only) -- R1: 65 new (65 total); R2: 9 new (42 total); R3: 6 new (50 total); R4: 0 new (50 total); UNIQUE: 80]'
  );

  // Edge control 1: null/aborted R3 & R4
  const rNull = runP6b({ cr1: 'Genesis 1:1', cr2: '', cr3: null, cr4: undefined });
  assert.strictEqual(rNull.p6b.unique_total, 1);
  assert.strictEqual(rNull.p6b.rounds.R3.new_count, 0);
  assert.strictEqual(rNull.p6b.rounds.R4.new_count, 0);

  // Edge control 2: duplicate citations in same & later rounds
  const rDup = runP6b({
    cr1: 'Romans 1:3 and Romans 1:3 and Acts 2:30.',
    cr2: 'Romans 1:3 again, plus 2 Samuel 7:12.',
    cr3: 'Acts 2:30 repeated.',
    cr4: 'Romans 1:3 and 2 Samuel 7:12.',
  });
  assert.strictEqual(rDup.p6b.rounds.R1.new_count, 2);
  assert.strictEqual(rDup.p6b.rounds.R1.total_count, 2);
  assert.strictEqual(rDup.p6b.rounds.R2.new_count, 1);
  assert.strictEqual(rDup.p6b.rounds.R2.total_count, 2);
  assert.strictEqual(rDup.p6b.rounds.R3.new_count, 0);
  assert.strictEqual(rDup.p6b.rounds.R4.new_count, 0);
  assert.strictEqual(rDup.p6b.unique_total, 3);

  // Verify saveBody keys string in Build Save Body is byte-identical vs Base (zero RPC column changes)
  const extractSaveBody = src => {
    const i = src.indexOf('saveBody:{');
    assert(i >= 0, 'saveBody not found');
    return src.slice(i, src.indexOf('}}}];', i));
  };
  assert.strictEqual(extractSaveBody(bsbCand), extractSaveBody(bsbBase), 'saveBody RPC columns unexpectedly modified');
});

console.log(JSON.stringify({ base_mode: baseMode, pass, fail }));
process.exit(fail === 0 ? 0 : 1);
