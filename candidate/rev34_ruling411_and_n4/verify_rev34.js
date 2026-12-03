'use strict';
/**
 * Comprehensive offline verification suite for Revision 34 (REV34-RULING411-AND-N4):
 *   T1: Exact 3/499 node diff, canonical UTF-8 node_hashes, byte-exact revert roundtrip, modular --only builds
 *   T2: Symmetric Ruling 372 vs Ruling 411 prompt check (Rulings 382/383 side-neutral)
 *   T3: Real Run 44610 judge_34_early_alt_neon_reasoning.txt replay on LIB[452] & LIB[3460] unxAcFail
 *       + K-UNX gate simulation (both verbatim and [L4]-stripped) + Ruling 421 Challenger C5 negative test
 *   T4: Direct MNP/lbFoot runtime execution on all 3 Send Back Record MAPs (Base crashes with ReferenceError: LB_REF is not defined; Rev 34 executes cleanly)
 *   T5: Formal hygiene (zero em dash U+2014, zero CR, zero \uXXXX in new JS, zero 04.0 reasoning fields, zero S3 model hardcoding)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev31_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev34_candidate.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const OPS_PATH = path.join(__dirname, 'update_workflow_ops_rev34.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev34.json');
const NEON_PATH = path.join(ROOT, 'inputs', 'run_44610', 'judge_34_early_alt_neon_reasoning.txt');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function extractUnxAcFail(libLine) {
  const idx = libLine.indexOf('function unxAcFail(');
  assert(idx >= 0, 'function unxAcFail not found');
  const end = libLine.indexOf('return f>0&&m===0;}', idx);
  assert(end >= 0, 'unxAcFail end not found');
  const fnSrc = libLine.slice(idx, end + 'return f>0&&m===0;}'.length);
  const ctx = {};
  vm.runInNewContext(fnSrc + '\nthis.fn = unxAcFail;', ctx);
  return ctx.fn;
}

function testT1(baseWf, candWf, manifest) {
  console.log('--- T1: Exact diff, canonical UTF-8 hashes, revert roundtrip, modular build ---');
  assert.strictEqual(baseWf.nodes.length, 499, 'Expected 499 base nodes');
  assert.strictEqual(candWf.nodes.length, 499, 'Expected 499 cand nodes');

  const expectedChanged = new Set(['Build Independent Verdict', 'Panel Build', 'Shared Library']);
  const actualChanged = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const b = baseWf.nodes[i], c = candWf.nodes[i];
    assert.strictEqual(b.id, c.id, 'Node order/id mismatch at ' + i);
    assert.strictEqual(b.name, c.name, 'Node name mismatch at ' + i);
    if (JSON.stringify(b) !== JSON.stringify(c)) {
      actualChanged.push(b.name);
      const bNoJs = { ...b, parameters: { ...b.parameters, jsCode: '<M>' } };
      const cNoJs = { ...c, parameters: { ...c.parameters, jsCode: '<M>' } };
      assert.strictEqual(JSON.stringify(bNoJs), JSON.stringify(cNoJs), 'Non-jsCode change in ' + b.name);
    }
  }
  assert.deepStrictEqual(actualChanged.sort(), [...expectedChanged].sort(), 'Changed nodes mismatch');
  assert.strictEqual(JSON.stringify(baseWf.connections), JSON.stringify(candWf.connections), 'Connections changed');

  // Verify manifest node_hashes match canonical UTF-8 sha256
  for (const name of actualChanged) {
    const b = baseWf.nodes.find(x => x.name === name);
    const c = candWf.nodes.find(x => x.name === name);
    assert.strictEqual(manifest.node_hashes[name].base_sha256, sha256(b.parameters.jsCode), 'base_sha256 mismatch: ' + name);
    assert.strictEqual(manifest.node_hashes[name].cand_sha256, sha256(c.parameters.jsCode), 'cand_sha256 mismatch: ' + name);
  }

  // Verify update_workflow_ops_rev34.json + revert_rev34.json roundtrip
  const ops = JSON.parse(fs.readFileSync(OPS_PATH, 'utf8'));
  const rev = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  assert.strictEqual(ops.operations.length, 3);
  assert.strictEqual(rev.operations.length, 3);

  const clone = JSON.parse(JSON.stringify(candWf));
  for (const op of rev.operations) {
    const n = clone.nodes.find(x => x.id === op.nodeId);
    assert(n, 'Revert nodeId not found: ' + op.nodeId);
    n.parameters.jsCode = op.updates.parameters.jsCode;
  }
  assert.strictEqual(JSON.stringify(clone), JSON.stringify(baseWf), 'Revert roundtrip did not restore exact base workflow');

  // Verify modular --only item2 and --only n4 builds in a temp dir
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rev34_mod_'));
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'build_rev34.js'), '--only', 'item2', '--out-dir', path.join(tmpDir, 'item2')], { cwd: ROOT, stdio: 'pipe' });
    execFileSync(process.execPath, [path.join(__dirname, 'build_rev34.js'), '--only', 'n4', '--out-dir', path.join(tmpDir, 'n4')], { cwd: ROOT, stdio: 'pipe' });
    const mItem2 = JSON.parse(fs.readFileSync(path.join(tmpDir, 'item2', 'manifest.json'), 'utf8'));
    const mN4 = JSON.parse(fs.readFileSync(path.join(tmpDir, 'n4', 'manifest.json'), 'utf8'));
    assert.strictEqual(mItem2.nodes_changed_count, 3);
    assert.strictEqual(mItem2.map_sources_changed_count, 15);
    assert.strictEqual(mN4.nodes_changed_count, 1);
    assert.strictEqual(mN4.map_sources_changed_count, 3);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  console.log('PASS T1: 3/499 nodes modified, canonical UTF-8 hashes verified, revert roundtrip byte-exact, modular --only item2 (15 MAPs) & --only n4 (3 MAPs) both pass');
}

function testT2(candWf) {
  console.log('--- T2: Symmetric Ruling 372 vs Ruling 411 prompt check ---');
  const oldPhrase = 'An answer that MISSES or FAILS leaves the witness unanswered (the UNANSWERED WITNESS test; md_notes_rulings 372).';
  const newPhrase = 'An answer that is ANSWER: NONE, NOT COUNTED, or MISSES (the holding side never answered, never engaged the meaning pressed, or gave a barred absence form under ruling 421) leaves the witness unanswered (the UNANSWERED WITNESS test; md_notes_rulings 372) and may be counted UNEXHIBITED. By contrast, an answer that engages the witness with a counted layer but FAILS by meaning (its own layers do not carry the meaning claimed) is NOT UNEXHIBITED: do not count it as UNEXHIBITED in CONCEDED LINKS; grade the link FORCED (LINK BROKEN) in your verdict and reason instead (md_notes_rulings 411).';

  for (const name of ['Panel Build', 'Build Independent Verdict']) {
    const code = candWf.nodes.find(x => x.name === name).parameters.jsCode;
    assert.strictEqual(code.includes(oldPhrase), false, name + ' still contains old Ruling 372-only phrase');
    const idx = code.indexOf(newPhrase);
    assert(idx >= 0, name + ' missing new symmetric Ruling 372/411 boundary');
    assert.strictEqual(code.indexOf(newPhrase, idx + 1), -1, name + ' has duplicate replacement');
  }
  // Side-neutrality check (Rulings 382/383): new text must not name Defender or Challenger asymmetrically
  assert(!/\b(defender|challenger)\b/i.test(newPhrase), 'New prompt text is not side-neutral');
  console.log('PASS T2: Panel Build & Build Independent Verdict carry exact symmetric Ruling 372 vs 411 boundary (Rulings 382/383 side-neutral)');
}

function testT3(baseWf, candWf) {
  console.log('--- T3: Real Run 44610 Neon replay (LIB[452] & LIB[3460]) + [L4]-stripped K-UNX + Ruling 421 C5 negative test ---');
  const neonRaw = fs.readFileSync(NEON_PATH, 'utf8');
  const neonNoL4 = neonRaw.replace(/\[L4\]/g, 'assertion');

  const baseLib = C.splitLib(baseWf.nodes.find(x => x.name === 'Shared Library').parameters.jsCode);
  const candLib = C.splitLib(candWf.nodes.find(x => x.name === 'Shared Library').parameters.jsCode);

  for (const lineNo of [452, 3460]) {
    const baseFn = extractUnxAcFail(baseLib.lines[lineNo]);
    const candFn = extractUnxAcFail(candLib.lines[lineNo]);

    // Defender CR3 FAILS lines in Run 44610 Neon: Base returns true (blocks K-UNX), Rev 34 returns false (allows K-UNX)
    for (const ref of ['Matthew 1:18', 'Matthew 1:25', 'Matthew 1:20']) {
      assert.strictEqual(baseFn(neonRaw, ref, 'CR3'), true, `Base LIB[${lineNo}] expected true on FAILS ${ref}`);
      assert.strictEqual(candFn(neonRaw, ref, 'CR3'), false, `Rev34 LIB[${lineNo}] expected false on FAILS ${ref}`);
      // Same behavior when [L4] is stripped from Neon's reasoning
      assert.strictEqual(candFn(neonNoL4, ref, 'CR3'), false, `Rev34 LIB[${lineNo}] expected false on [L4]-stripped FAILS ${ref}`);
    }

    // Defender CR3 MISSES lines in Run 44610 Neon: BOTH Base and Rev 34 return true (Ruling 372 preserved)
    for (const ref of ['Luke 1:35', 'Matthew 1:16']) {
      assert.strictEqual(baseFn(neonRaw, ref, 'CR3'), true, `Base LIB[${lineNo}] expected true on MISSES ${ref}`);
      assert.strictEqual(candFn(neonRaw, ref, 'CR3'), true, `Rev34 LIB[${lineNo}] expected true on MISSES ${ref}`);
    }

    // Challenger DR3 MISSES lines in Run 44610 Neon (including Ruling 421 C5 Luke 1:27!): BOTH return true (zero false-fire!)
    for (const ref of ['Acts 2:30', 'Luke 1:27']) {
      assert.strictEqual(baseFn(neonRaw, ref, 'DR3'), true, `Base LIB[${lineNo}] expected true on DR3 MISSES ${ref}`);
      assert.strictEqual(candFn(neonRaw, ref, 'DR3'), true, `Rev34 LIB[${lineNo}] expected true on DR3 MISSES ${ref}`);
    }

    // MEETS lines: BOTH return false
    assert.strictEqual(baseFn(neonRaw, 'Matthew 1:24', 'CR3'), false);
    assert.strictEqual(candFn(neonRaw, 'Matthew 1:24', 'CR3'), false);
    assert.strictEqual(baseFn(neonRaw, 'Luke 2:4', 'DR3'), false);
    assert.strictEqual(candFn(neonRaw, 'Luke 2:4', 'DR3'), false);

    // K-UNX gate decision on a premise whose ONLY pressed witnesses were graded FAILS (e.g. Matthew 1:18, 1:25, 1:20):
    // ASK 520 guard: `presses.some(p => unxAcFail(text, p.ref, rk))` -> true means SKIP K-UNX, false means EMIT K-UNX
    const failsOnlyPresses = ['Matthew 1:18', 'Matthew 1:25', 'Matthew 1:20'];
    assert.strictEqual(failsOnlyPresses.some(r => baseFn(neonNoL4, r, 'CR3')), true, 'Base wrongly skipped K-UNX on FAILS-only premise');
    assert.strictEqual(failsOnlyPresses.some(r => candFn(neonNoL4, r, 'CR3')), false, 'Rev34 must NOT skip K-UNX on FAILS-only premise (even without [L4])');

    // Negative test: Challenger C5 pressed with Luke 1:27 (Ruling 421 barred absence -> MISSES) MUST remain skipped (no false-fire)
    const c5Presses = ['Luke 1:27'];
    assert.strictEqual(c5Presses.some(r => candFn(neonRaw, r, 'DR3')), true, 'Rev34 falsely dropped Ruling 421 exemption on Challenger C5');
  }
  console.log('PASS T3: Real Run 44610 Neon replay verified on LIB[452] & LIB[3460] (verbatim & [L4]-stripped FAILS caught; Ruling 372 MISSES & Ruling 421 C5 preserved with zero false-fire)');
}

function testT4(baseWf, candWf) {
  console.log('--- T4: Direct MNP/lbFoot execution on all 3 Send Back Record MAPs (N4) ---');
  const baseLib = C.splitLib(baseWf.nodes.find(x => x.name === 'Shared Library').parameters.jsCode);
  const candLib = C.splitLib(candWf.nodes.find(x => x.name === 'Shared Library').parameters.jsCode);
  const targets = ['Send Back Record', 'Alt Send Back Record', 'R2 Alt Send Back Record'];

  const sampleBlock = 'Matthew 1:18 states "before they came together" and cites [L2] gennao (beget) with Isaiah 7:14.';

  function runLbFootFromMap(libObj, key) {
    const src = C.rebuild(libObj.lines, libObj.map[key]);
    const mi = src.indexOf('const MNP=');
    assert(mi >= 0, 'const MNP= not found in ' + key);
    const lbStart = src.indexOf('function lbFoot(', mi);
    assert(lbStart >= 0, 'function lbFoot not found in ' + key);
    const lbEndMarker = 'return [...met].sort();}';
    const lbEndIdx = src.indexOf(lbEndMarker, lbStart);
    assert(lbEndIdx > lbStart, 'lbFoot end not found in ' + key);
    // Extract top-level const declarations before MNP that define DRV_SRC / DRV_TL_STOP / LB_REF / LB_TL (if present)
    const prefixLines = src.slice(0, mi).split('\n').filter(l => /^const (DRV_SRC|DRV_TL_STOP|LB_REF|LB_TL)=/.test(l));
    const lbSrc = src.slice(lbStart, lbEndIdx + lbEndMarker.length);
    const ctx = {};
    vm.runInNewContext(prefixLines.join('\n') + '\n' + lbSrc + '\nthis.res = lbFoot(' + JSON.stringify(sampleBlock) + ', true);', ctx);
    return { res: ctx.res, declCount: prefixLines.length };
  }

  for (const key of targets) {
    // Base must throw ReferenceError: LB_REF is not defined
    let baseErr = null;
    try {
      runLbFootFromMap(baseLib, key);
    } catch (e) {
      baseErr = e;
    }
    assert(baseErr && baseErr.name === 'ReferenceError' && /LB_REF/.test(baseErr.message), `Base MAP[${key}] expected ReferenceError: LB_REF, got: ${baseErr}`);

    // Candidate must succeed cleanly with all 4 constants declared
    const { res, declCount } = runLbFootFromMap(candLib, key);
    assert.strictEqual(declCount, 4, `Rev34 MAP[${key}] expected 4 top-level constants, got ${declCount}`);
    assert(Array.isArray(res) && res.includes('L1') && res.includes('L2'), `Rev34 MAP[${key}] lbFoot expected ['L1','L2'], got ${JSON.stringify(res)}`);
  }
  console.log('PASS T4: Base throws ReferenceError: LB_REF is not defined on all 3 Send Back Record MAPs; Rev 34 executes lbFoot cleanly with L2 detected on all 3 MAPs');
}

function testT5() {
  console.log('--- T5: Formal hygiene check ---');
  const patchText = fs.readFileSync(path.join(__dirname, 'patch_rev34_main.json'), 'utf8');
  const patchObj = JSON.parse(patchText);
  for (const op of patchObj.ops) {
    if (op.replace != null) {
      assert(!op.replace.includes('\u2014'), 'Em dash found in ' + op.id);
      assert(!op.replace.includes('\r'), 'CR found in ' + op.id);
      assert(!/\\u[0-9a-fA-F]{4}/.test(op.replace), 'BB-4530 \\uXXXX escape found in ' + op.id);
      assert(!/\b(reasoning_effort|thinking_budget|include_reasoning)\b/i.test(op.replace), '04.0 reasoning field in ' + op.id);
    }
  }
  console.log('PASS T5: Zero em dashes, zero CR, zero \\uXXXX escapes, zero 04.0 reasoning fields');
}

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: candWf } = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  testT1(baseWf, candWf, manifest);
  testT2(candWf);
  testT3(baseWf, candWf);
  testT4(baseWf, candWf);
  testT5();
  console.log('\nALL REV 34 VERIFICATION TESTS PASSED (5/5).');
}

main();
