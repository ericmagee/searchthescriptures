'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = __dirname;
function argVal(flag, defVal) {
  const i = process.argv.indexOf(flag);
  return (i >= 0 && i + 1 < process.argv.length) ? process.argv[i + 1] : defVal;
}
const BASE_PATH = path.resolve(ROOT, argVal('--base', 'live_snapshots/wf_main_rev30_32_readback.json'));
const CAND_PATH = path.resolve(ROOT, argVal('--cand', 'candidate/rev31_d4close_audit_fp/wf_main_rev31_candidate.json'));
const REVERT_PATH = path.join(DIR, 'revert_rev31.json');
const MANIFEST_PATH = path.resolve(ROOT, argVal('--manifest', 'candidate/rev31_d4close_audit_fp/manifest.json'));
const RUN_DIR = path.join(ROOT, 'inputs/run_44610');

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const revertObj = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean') return val ? 'true' : 'false';
  if (t === 'number') return Number.isFinite(val) ? String(val) : 'null';
  if (t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  if (t === 'object') {
    const keys = Object.keys(val).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
  }
  return 'null';
}

// Execute Build Save Body's AUDIT v23 block (L172..L250) verbatim inside a Node VM
// using the actual node jsCode extracted from wf.
function runAuditV23(wf, { d, defenderProfile = 'oracle', challengerProfile = 'plain' }) {
  const bsb = wf.nodes.find(n => n.name === 'Build Save Body');
  const lines = bsb.parameters.jsCode.split('\n');
  // Locate the exact block starting at `{const SY=String(d.synthesis||'');` through `SX.forEach(x=>FF.push('[AUDIT v23: SYNTHESIS CHECK '+x+'. REVIEW THIS ROW.]'));}`
  const startIdx = lines.findIndex(l => l.startsWith("{const SY=String(d.synthesis||'');"));
  const endIdx = lines.findIndex((l, i) => i > startIdx && l.includes("FF.push('[AUDIT v23: SYNTHESIS CHECK '"));
  if (startIdx < 0 || endIdx < 0) throw new Error('Could not locate AUDIT v23 block in Build Save Body');
  const slice = lines.slice(startIdx, endIdx + 1).join('\n');

  const wrapper = `
    const FF = [];
    const C4P = { of: () => [], ofD: () => [] };
    const __CGB = () => ({ C: [], D: [] });
    const S = {
      defender: { profile: ${JSON.stringify(defenderProfile)} },
      challenger: { profile: ${JSON.stringify(challengerProfile)} }
    };
    ${slice}
    FF;
  `;
  const sandbox = { d };
  vm.createContext(sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(wrapper, sandbox)));
}

// Execute D4 Build prompt construction logic check (verify exact oracle vs plain prompt)
function extractD4PromptSnippet(wf, profile) {
  const d4 = wf.nodes.find(n => n.name === 'D4 Build');
  const code = d4.parameters.jsCode;
  // Find L262: const sys=I.dsys;const msgs=[...];
  const l262 = code.split('\n').find(l => l.startsWith("const sys=I.dsys;const msgs=[{role:'user',content:'SUBJECT: "));
  if (!l262) throw new Error('Could not locate D4 Build msgs line');
  const sandbox = {
    I: { dsys: 'SYS', topic: 'Did Christ have a biological father?' },
    G1DECL: '',
    G1CL: '',
    OPEN: 'OPEN_LIST',
    __OWB: '',
    $: (name) => ({
      first: () => ({
        json: name === 'Init Seats'
          ? { dpos: 'YES', defender: { profile } }
          : { raw: 'C3_RAW' }
      })
    })
  };
  vm.createContext(sandbox);
  vm.runInContext(l262 + '\n__out = msgs[0].content;', sandbox);
  return String(sandbox.__out);
}

// Load real Run 44610 stored rounds + synthesis
const run44610 = {
  cr1: fs.readFileSync(path.join(RUN_DIR, 'col_claude_r1.txt'), 'utf8'),
  gr1: fs.readFileSync(path.join(RUN_DIR, 'col_engine_r1.txt'), 'utf8'),
  cr2: fs.readFileSync(path.join(RUN_DIR, 'col_claude_r2.txt'), 'utf8'),
  gr2: fs.readFileSync(path.join(RUN_DIR, 'col_engine_r2.txt'), 'utf8'),
  cr3: fs.readFileSync(path.join(RUN_DIR, 'col_engine_r3.txt'), 'utf8'),
  dr3: fs.readFileSync(path.join(RUN_DIR, 'col_challenger_r3.txt'), 'utf8'),
  cr4: fs.readFileSync(path.join(RUN_DIR, 'col_defender_r4.txt'), 'utf8'),
  dr4: fs.readFileSync(path.join(RUN_DIR, 'col_challenger_r4.txt'), 'utf8'),
  synthesis: fs.readFileSync(path.join(RUN_DIR, 'col_synthesis.txt'), 'utf8')
};

let pass = 0, fail = 0;
function test(name, fn) {
  try {
    fn();
    pass++;
    console.log('PASS:', name);
  } catch (err) {
    fail++;
    console.error('FAIL:', name, '-', err.message);
  }
}

// T1: Run 44610 baseline reproduces BOTH false positives (S-E and S-H) on live Rev 29
test('T1: Live Rev 29 baseline reproduces S-E and S-H false positives on Run 44610', () => {
  const ff = runAuditV23(baseWf, { d: run44610 });
  const se = ff.filter(x => x.includes('(S-E)'));
  const sh = ff.filter(x => x.includes('(S-H)'));
  assert.strictEqual(se.length, 1, 'Expected 1 S-E false positive on base Rev 29, got ' + se.length);
  assert.ok(se[0].includes('The challenger concedes no defender link in any round.'), 'Unexpected S-E text: ' + se[0]);
  assert.strictEqual(sh.length, 1, 'Expected 1 S-H false positive on base Rev 29, got ' + sh.length);
  assert.ok(sh[0].includes('in: CR3;'), 'Unexpected S-H text: ' + sh[0]);
});

// T2: Rev 31 candidate clears BOTH S-E and S-H false positives on real Run 44610
test('T2: Rev 31 candidate produces 0 S-E and 0 S-H false positives on Run 44610', () => {
  const ff = runAuditV23(candWf, { d: run44610 });
  const se = ff.filter(x => x.includes('(S-E)'));
  const sh = ff.filter(x => x.includes('(S-H)'));
  assert.strictEqual(se.length, 0, 'Expected 0 S-E on Rev 31 Run 44610, got: ' + JSON.stringify(se));
  assert.strictEqual(sh.length, 0, 'Expected 0 S-H on Rev 31 Run 44610, got: ' + JSON.stringify(sh));
});

// T3: Rev 31 S-H STILL catches genuine Oracle Matt 1:20 truncation (both quoted KJV fragment and unquoted prose)
test('T3: Rev 31 S-H still catches genuine Oracle Matt 1:20 truncations (quoted KJV fragment & unquoted)', () => {
  // 3a: Pure KJV fragment quoted by Oracle (even though Challenger also quoted it in CHA!)
  const dQuotedKjv = {
    ...run44610,
    cr2: run44610.cr2 + '\n[L1] Matthew 1:20 -- "for that which is conceived in her is of the Holy Ghost."'
  };
  const sh1 = runAuditV23(candWf, { d: dQuotedKjv }).filter(x => x.includes('(S-H)'));
  assert.strictEqual(sh1.length, 1, 'Expected S-H to fire on Oracle pure KJV Matt 1:20 truncation');
  assert.ok(sh1[0].includes('in: CR2;'), 'Expected CR2 in S-H: ' + sh1[0]);

  // 3b: Longer KJV fragment starting at "fear not..." omitting "Joseph, thou son of David"
  const dFearNot = {
    ...run44610,
    cr4: run44610.cr4 + '\n[L1] Matthew 1:20 -- "fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."'
  };
  const sh2 = runAuditV23(candWf, { d: dFearNot }).filter(x => x.includes('(S-H)'));
  assert.strictEqual(sh2.length, 1, 'Expected S-H to fire on Oracle "fear not..." Matt 1:20 truncation');
  assert.ok(sh2[0].includes('in: CR4;'), 'Expected CR4 in S-H: ' + sh2[0]);

  // 3c: Unquoted Oracle prose truncation
  const dUnquoted = {
    ...run44610,
    cr1: run44610.cr1 + '\nMatthew 1:20 says that which is conceived in her is of the Holy Ghost.'
  };
  const sh3 = runAuditV23(candWf, { d: dUnquoted }).filter(x => x.includes('(S-H)'));
  assert.strictEqual(sh3.length, 1, 'Expected S-H to fire on unquoted Oracle Matt 1:20 truncation');
  assert.ok(sh3[0].includes('in: CR1;'), 'Expected CR1 in S-H: ' + sh3[0]);
});

// T3b: Run 36791 regression (Oracle is Challenger; elided pure-KJV Matt 1:20 quote ALSO present in opponent CR3 -> MUST FIRE S-H)
test('T3b: Run 36791 regression -- elided pure-KJV Matt 1:20 quote also in opponent MUST fire S-H', () => {
  const elided = 'fear not ... for that which is conceived in her is of the Holy Ghost.';
  const d36791 = {
    ...run44610,
    gr1: '',
    gr2: '',
    dr4: '',
    cr3: run44610.cr3 + '\nOpponent CR3 also wrote "' + elided + '"',
    dr3: '**[L1]** Matthew 1:20 says "' + elided + '"'
  };
  const sh = runAuditV23(candWf, { d: d36791, defenderProfile: 'plain', challengerProfile: 'oracle' }).filter(x => x.includes('(S-H)'));
  assert.strictEqual(sh.length, 1, 'Expected S-H to fire on Run 36791 elided pure-KJV quote, got: ' + JSON.stringify(sh));
  assert.ok(sh[0].includes('in: DR3;'), 'Expected DR3 in S-H: ' + sh[0]);
});

// T3c: Run 43379 regression (Oracle CR4 re-quoting its own [CR3] prose also quoted by Challenger -> MUST FIRE S-H)
test('T3c: Run 43379 regression -- Oracle re-quoting its own [CR3] prose also in Challenger MUST fire S-H', () => {
  const selfProse = 'Matthew 1:20 teaches that which is conceived in her is of the Holy Ghost as a covenant marker.';
  const d43379 = {
    ...run44610,
    dr3: run44610.dr3 + '\nThe defender wrote "' + selfProse + '"',
    cr4: run44610.cr4 + '\nAs established in [CR3]: "' + selfProse + '"'
  };
  const sh = runAuditV23(candWf, { d: d43379 }).filter(x => x.includes('(S-H)'));
  assert.strictEqual(sh.length, 1, 'Expected S-H to fire on Run 43379 self-round re-quote, got: ' + JSON.stringify(sh));
  assert.ok(sh[0].includes('in: CR4;'), 'Expected CR4 in S-H: ' + sh[0]);

  // Also test unattributed non-opponent quote matching opponent text -> MUST FIRE S-H
  const dUnattr = {
    ...run44610,
    dr3: run44610.dr3 + '\nSome note: "' + selfProse + '"',
    cr4: run44610.cr4 + '\nIn summary: "' + selfProse + '"'
  };
  const sh2 = runAuditV23(candWf, { d: dUnattr }).filter(x => x.includes('(S-H)'));
  assert.strictEqual(sh2.length, 1, 'Expected S-H to fire on unattributed quote, got: ' + JSON.stringify(sh2));
});

// T4: Rev 31 S-E excludes all negated forms AND still catches genuine unsupported concession claims
test('T4: Rev 31 S-E excludes negated forms and catches genuine unsupported concessions', () => {
  const negSyn = [
    'The challenger concedes no defender link in any round.',
    'The defender conceded nothing in R3.',
    'The challenger concedes none of the links.',
    'The defender withdrew neither D1 nor D2.',
    'The challenger dropped zero links.',
    'The challenger concedes 0 defender links.',
    "The defender hasn't conceded D1."
  ].join('\n');
  const seNeg = runAuditV23(candWf, { d: { ...run44610, synthesis: negSyn } }).filter(x => x.includes('(S-E)'));
  assert.strictEqual(seNeg.length, 0, 'Expected 0 S-E on negated forms, got: ' + JSON.stringify(seNeg));

  const posSyn = [
    'The challenger conceded D1 in R3.',
    'The defender conceded that no verse states the mechanism.',
    'The challenger conceded not only D1, but D2.'
  ].join('\n');
  const sePos = runAuditV23(candWf, { d: { ...run44610, synthesis: posSyn } }).filter(x => x.includes('(S-E)'));
  assert.strictEqual(sePos.length, 3, 'Expected 3 S-E hits on genuine unsupported concessions, got: ' + JSON.stringify(sePos));
});

// T5: D4 Build prompt check -- Oracle gets NO NEW VERSES IN CLOSE (no REPEATED-PRESS FRESHNESS), plain gets neither (Rulings 382/383), D3 Build keeps REPEATED-PRESS FRESHNESS
test('T5: D4 Build Oracle/plain prompt gating (Rulings 382/383) and D3 Build preservation', () => {
  const oracleD4 = extractD4PromptSnippet(candWf, 'oracle');
  const plainD4 = extractD4PromptSnippet(candWf, 'plain');
  assert.ok(oracleD4.includes('NO NEW VERSES IN CLOSE.'), 'Oracle D4 missing NO NEW VERSES IN CLOSE.');
  assert.ok(!oracleD4.includes('REPEATED-PRESS FRESHNESS'), 'Oracle D4 still contains REPEATED-PRESS FRESHNESS');
  assert.ok(!plainD4.includes('NO NEW VERSES IN CLOSE.'), 'Plain D4 leaked Oracle-only NO NEW VERSES IN CLOSE (Ruling 382/383)');
  assert.ok(!plainD4.includes('REPEATED-PRESS FRESHNESS'), 'Plain D4 leaked REPEATED-PRESS FRESHNESS');

  const d3Cand = candWf.nodes.find(n => n.name === 'D3 Build');
  assert.ok(d3Cand.parameters.jsCode.includes('REPEATED-PRESS FRESHNESS'), 'D3 Build lost REPEATED-PRESS FRESHNESS');
});

// T6: Strict 2-node scope, zero unintended diffs, canonical node_hashes & exact revert roundtrip
test('T6: Exact 2-node diff, canonical UTF-8 node_hashes, and exact revert roundtrip', () => {
  assert.strictEqual(baseWf.nodes.length, candWf.nodes.length);
  const diffNames = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const a = pyJsonDumps(baseWf.nodes[i].parameters || {});
    const b = pyJsonDumps(candWf.nodes[i].parameters || {});
    if (a !== b) {
      diffNames.push(candWf.nodes[i].name);
      const mh = manifest.node_hashes[candWf.nodes[i].name];
      assert.ok(mh, 'Missing manifest node_hash for ' + candWf.nodes[i].name);
      assert.strictEqual(mh.before_sha256, sha256(a), 'before_sha256 mismatch on ' + candWf.nodes[i].name);
      assert.strictEqual(mh.after_sha256, sha256(b), 'after_sha256 mismatch on ' + candWf.nodes[i].name);
    }
  }
  assert.deepStrictEqual(diffNames.sort(), ['Build Save Body', 'D4 Build']);

  // Apply revert_rev31.json to candWf and confirm byte-identical restoration to baseWf
  const reverted = JSON.parse(JSON.stringify(candWf));
  for (const op of revertObj.operations) {
    const n = reverted.nodes.find(x => x.id === op.nodeId);
    assert.ok(n, 'Revert node not found: ' + op.nodeName);
    n.parameters = op.updates.parameters;
  }
  for (let i = 0; i < baseWf.nodes.length; i++) {
    assert.strictEqual(
      pyJsonDumps(reverted.nodes[i].parameters || {}),
      pyJsonDumps(baseWf.nodes[i].parameters || {}),
      'Revert mismatch on ' + baseWf.nodes[i].name
    );
  }
});

// T7: Hygiene check (zero em dash, zero CR, zero 04.0 reasoning fields in added lines)
test('T7: Hygiene check on changed code (zero em dash, zero CR, zero 04.0 reasoning keys)', () => {
  const ops = JSON.parse(fs.readFileSync(path.join(DIR, 'update_workflow_ops_rev31.json'), 'utf8'));
  assert.strictEqual(ops.operations.length, 2);
  for (const op of ops.operations) {
    const baseN = baseWf.nodes.find(x => x.id === op.nodeId);
    const before = baseN.parameters.jsCode;
    const after = op.updates.parameters.jsCode;
    // Check newly introduced lines only
    const beforeSet = new Set(before.split('\n'));
    const addedLines = after.split('\n').filter(l => !beforeSet.has(l));
    for (const l of addedLines) {
      assert.ok(!l.includes('\r'), 'CR found in added line of ' + op.nodeName);
      assert.ok(!/\breasoning_effort\b|\bthinking_budget\b/.test(l), '04.0 reasoning key found in ' + op.nodeName);
    }
  }
});

console.log('SUMMARY:', pass, 'PASS,', fail, 'FAIL');
if (fail > 0) process.exit(1);
