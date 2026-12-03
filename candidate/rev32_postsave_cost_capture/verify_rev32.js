'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = __dirname;
function argVal(flag, defVal) {
  const i = process.argv.indexOf(flag);
  return (i >= 0 && i + 1 < process.argv.length) ? process.argv[i + 1] : defVal;
}
const BASE_PATH = path.resolve(ROOT, argVal('--base', 'live_snapshots/wf_main_rev29_readback.json'));
const CAND_PATH = path.resolve(ROOT, argVal('--cand', 'candidate/rev32_postsave_cost_capture/wf_main_rev32_candidate.json'));
const OPS_PATH = path.join(DIR, 'update_workflow_ops_rev32.json');
const REVERT_PATH = path.join(DIR, 'revert_rev32.json');
const MANIFEST_PATH = path.resolve(ROOT, argVal('--manifest', 'candidate/rev32_postsave_cost_capture/manifest.json'));

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const opsObj = JSON.parse(fs.readFileSync(OPS_PATH, 'utf8'));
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

function bfsFrom(connections, start) {
  const seen = new Set([start]);
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    const c = connections[cur];
    if (!c || !c.main) continue;
    for (const out of c.main) {
      for (const e of (out || [])) {
        if (e && e.node && !seen.has(e.node)) {
          seen.add(e.node);
          q.push(e.node);
        }
      }
    }
  }
  return seen;
}

const TARGET_SET = new Set(manifest.wired_nodes);
const HARD_EXCLUSIONS = [
  'Cure Check', 'Cure Normalize', 'Cure Build', 'Cure Call openrouter',
  'Provider Removed Stop', 'Panel Failure Note', 'Dry Failed?', 'Dry Failure Stop',
  'Panel Tokens', 'Write Tokens?', 'Write Tokens',
  'Get Row', 'Get Judgments', 'Get Verse', 'Get Guards', 'Format Markdown',
  'Plain Rule Lines', 'Save to Drive', 'Raise If Incomplete',
  'Failure Salvage', 'Salvage Save', 'Salvage Tokens', 'Salvage Write Tokens',
  'Save Incomplete to Drive', 'Salvage Stop'
];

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

// T1: ZERO jsCode or parameters changes across all 499 nodes
test('T1: Zero jsCode or parameters changes across all 499 nodes', () => {
  assert.strictEqual(baseWf.nodes.length, candWf.nodes.length);
  for (let i = 0; i < baseWf.nodes.length; i++) {
    assert.strictEqual(
      pyJsonDumps(baseWf.nodes[i].parameters || {}),
      pyJsonDumps(candWf.nodes[i].parameters || {}),
      'Parameters changed on ' + baseWf.nodes[i].name
    );
  }
});

// T2: Exact 30 wired nodes -- all post-Check Save, previously onError unset, main[0] byte-identical, main[1] -> Panel Failure Note
test('T2: Exact 30 wired nodes post-Check Save with main[0] preserved and main[1] -> Panel Failure Note', () => {
  const reach = bfsFrom(baseWf.connections, 'Check Save');
  assert.strictEqual(manifest.wired_node_count, 30);
  const changedOnError = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const bn = baseWf.nodes[i];
    const cn = candWf.nodes[i];
    if ((bn.onError || null) !== (cn.onError || null)) {
      changedOnError.push(cn.name);
      assert.strictEqual(bn.onError, undefined, 'Base already had onError on ' + bn.name);
      assert.strictEqual(cn.onError, 'continueErrorOutput', 'Expected continueErrorOutput on ' + cn.name);
      assert.ok(reach.has(cn.name), 'Node not post-Check Save: ' + cn.name);
    }
  }
  assert.deepStrictEqual(changedOnError.slice().sort(), manifest.wired_nodes.slice().sort());

  // Check connections: ONLY those 30 nodes changed connections, main[0] exact match, main[1] -> Panel Failure Note
  const changedConns = [];
  for (const name of Object.keys(candWf.connections)) {
    const bc = pyJsonDumps(baseWf.connections[name] || {});
    const cc = pyJsonDumps(candWf.connections[name] || {});
    if (bc !== cc) {
      changedConns.push(name);
      assert.strictEqual(baseWf.connections[name].main.length, 1, 'Base mainLen != 1 on ' + name);
      assert.strictEqual(candWf.connections[name].main.length, 2, 'Cand mainLen != 2 on ' + name);
      assert.strictEqual(
        pyJsonDumps(baseWf.connections[name].main[0]),
        pyJsonDumps(candWf.connections[name].main[0]),
        'Happy-path main[0] altered on ' + name
      );
      assert.deepStrictEqual(candWf.connections[name].main[1], [{ node: 'Panel Failure Note', type: 'main', index: 0 }]);
    }
  }
  assert.deepStrictEqual(changedConns.slice().sort(), manifest.wired_nodes.slice().sort());
});

// T3: Hard exclusions & all existing continueRegularOutput / continueErrorOutput nodes untouched
test('T3: Hard exclusions and pre-existing onError nodes untouched', () => {
  for (const name of HARD_EXCLUSIONS) {
    assert.ok(!TARGET_SET.has(name), 'Hard exclusion in targets: ' + name);
    const bn = baseWf.nodes.find(n => n.name === name);
    const cn = candWf.nodes.find(n => n.name === name);
    if (bn && cn) {
      assert.strictEqual(bn.onError || null, cn.onError || null, 'onError changed on excluded ' + name);
      assert.strictEqual(
        pyJsonDumps(baseWf.connections[name] || {}),
        pyJsonDumps(candWf.connections[name] || {}),
        'Connection changed on excluded ' + name
      );
    }
  }
  // Verify every node that had continueRegularOutput or continueErrorOutput in base is identical in cand
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const bn = baseWf.nodes[i];
    const cn = candWf.nodes[i];
    if (bn.onError) {
      assert.strictEqual(bn.onError, cn.onError, 'Pre-existing onError altered on ' + bn.name);
      assert.strictEqual(
        pyJsonDumps(baseWf.connections[bn.name] || {}),
        pyJsonDumps(candWf.connections[cn.name] || {}),
        'Pre-existing connection altered on ' + bn.name
      );
    }
  }
});

// T4: Panel Failure Note caller count increased by exact 30 (13 -> 43) and routes to Panel Tokens -> Write Tokens
test('T4: Panel Failure Note callers increased 13 -> 43 and sink reaches Panel Tokens -> Write Tokens', () => {
  const countCallers = wf => {
    let n = 0;
    for (const c of Object.values(wf.connections)) {
      if (!c || !c.main) continue;
      for (const out of c.main) {
        if ((out || []).some(e => e.node === 'Panel Failure Note')) n++;
      }
    }
    return n;
  };
  assert.strictEqual(countCallers(baseWf), 13);
  assert.strictEqual(countCallers(candWf), 43);
  const fromSink = bfsFrom(candWf.connections, 'Panel Failure Note');
  assert.ok(fromSink.has('Dry Failed?'));
  assert.ok(fromSink.has('Panel Tokens'));
  assert.ok(fromSink.has('Write Tokens'));
  assert.ok(fromSink.has('Raise If Incomplete'));
});

// T5: Manifest node_hashes match exact before/after state SHA-256 and exact revert roundtrip restores baseWf
test('T5: Manifest node_hashes and exact revert roundtrip', () => {
  assert.strictEqual(opsObj.operations.length, 60);
  assert.strictEqual(revertObj.operations.length, 60);
  for (const name of manifest.wired_nodes) {
    const bn = baseWf.nodes.find(n => n.name === name);
    const cn = candWf.nodes.find(n => n.name === name);
    const h = manifest.node_hashes[name];
    assert.ok(h, 'Missing manifest hash for ' + name);
    assert.strictEqual(h.before_state_sha256, sha256(pyJsonDumps({ onError: bn.onError || null, main: baseWf.connections[name].main })));
    assert.strictEqual(h.after_state_sha256, sha256(pyJsonDumps({ onError: cn.onError || null, main: candWf.connections[name].main })));
  }

  // Apply revert_rev32.json to candWf and confirm byte-identical restoration to baseWf
  const rev = JSON.parse(JSON.stringify(candWf));
  for (const op of revertObj.operations) {
    if (op.type === 'removeConnection') {
      const m = rev.connections[op.source].main;
      m[op.sourceIndex] = (m[op.sourceIndex] || []).filter(e => !(e.node === op.target && e.index === op.targetIndex));
      while (m.length > 1 && m[m.length - 1].length === 0) m.pop();
    } else if (op.type === 'setNodeSettings') {
      const n = rev.nodes.find(x => x.id === op.nodeId);
      if (op.settings.onError === null) delete n.onError;
      else n.onError = op.settings.onError;
    }
  }
  assert.strictEqual(pyJsonDumps(rev), pyJsonDumps(baseWf), 'Reverted workflow not byte-identical to baseWf');
});

console.log('SUMMARY:', pass, 'PASS,', fail, 'FAIL');
if (fail > 0) process.exit(1);
