'use strict';
/**
 * Offline verification suite for Revision 34 v2 (REV34-V2-N4-ONLY):
 *   T1: Exact 1/499 node diff (Shared Library ONLY; Panel Build, Build Independent Verdict,
 *       and LIB[452]/LIB[3460] 100% untouched byte-for-byte vs live 00895e8e), canonical UTF-8 hashes,
 *       byte-exact revert_rev34_n4.json roundtrip.
 *   T2: Direct MNP/lbFoot VM execution on all 3 Send Back Record MAPs (Base throws ReferenceError: LB_REF;
 *       Rev 34 v2 returns ['L1','L2'] on italicized Greek transliteration and ['L1'] on stop-word prose).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev31_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev34_n4_candidate.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const OPS_PATH = path.join(__dirname, 'update_workflow_ops_rev34_n4.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev34_n4.json');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: candWf } = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  // T1: Exact 1/499 diff + Item 2 untouched + revert roundtrip
  console.log('--- T1: Exact 1/499 node diff, Item 2 untouched, canonical UTF-8 hashes, revert roundtrip ---');
  assert.strictEqual(baseWf.nodes.length, 499);
  assert.strictEqual(candWf.nodes.length, 499);
  const changed = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    if (JSON.stringify(baseWf.nodes[i]) !== JSON.stringify(candWf.nodes[i])) {
      changed.push(baseWf.nodes[i].name);
    }
  }
  assert.deepStrictEqual(changed, ['Shared Library']);
  assert.strictEqual(JSON.stringify(baseWf.connections), JSON.stringify(candWf.connections));

  const baseSL = baseWf.nodes.find(n => n.name === 'Shared Library');
  const candSL = candWf.nodes.find(n => n.name === 'Shared Library');
  assert.strictEqual(manifest.node_hashes['Shared Library'].base_sha256, sha256(baseSL.parameters.jsCode));
  assert.strictEqual(manifest.node_hashes['Shared Library'].cand_sha256, sha256(candSL.parameters.jsCode));

  // Verify ALL LIB lines (including LIB[452] and LIB[3460]) are 100% identical
  const baseLib = C.splitLib(baseSL.parameters.jsCode);
  const candLib = C.splitLib(candSL.parameters.jsCode);
  assert.strictEqual(baseLib.lines.length, candLib.lines.length);
  for (let i = 0; i < baseLib.lines.length; i++) {
    assert.strictEqual(candLib.lines[i], baseLib.lines[i], 'LIB line changed at ' + i);
  }
  assert.strictEqual(C.libSha16(candLib.lines), C.libSha16(baseLib.lines));

  // Verify ops & byte-exact revert roundtrip
  const ops = JSON.parse(fs.readFileSync(OPS_PATH, 'utf8'));
  const rev = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  assert.strictEqual(ops.operations.length, 1);
  assert.strictEqual(rev.operations.length, 1);
  const clone = JSON.parse(JSON.stringify(candWf));
  clone.nodes.find(n => n.id === rev.operations[0].nodeId).parameters.jsCode = rev.operations[0].updates.parameters.jsCode;
  assert.strictEqual(JSON.stringify(clone), JSON.stringify(baseWf), 'Revert roundtrip failed');
  console.log('PASS T1: 1/499 nodes modified (Shared Library only), 0 LIB lines changed (Item 2 100% untouched), revert roundtrip byte-exact');

  // T2: Direct lbFoot VM execution on all 3 Send Back Record MAPs
  console.log('--- T2: Direct MNP/lbFoot execution on all 3 Send Back Record MAPs (N4) ---');
  const targets = ['Send Back Record', 'Alt Send Back Record', 'R2 Alt Send Back Record'];
  const sampleL2 = 'Matthew 1:18 states "before they came together" and cites [L2] *synerchomai* (come together) with Isaiah 7:14.';
  const sampleStop = 'Matthew 1:18 states "before they came together" and gives a Greek word (meaning ordinary prose).';

  function runLbFoot(libObj, key, text) {
    const src = C.rebuild(libObj.lines, libObj.map[key]);
    const mi = src.indexOf('const MNP=');
    const lbStart = src.indexOf('function lbFoot(', mi);
    const lbEndMarker = 'return [...met].sort();}';
    const lbEnd = src.indexOf(lbEndMarker, lbStart);
    const prefix = src.slice(0, mi).split('\n').filter(l => /^const (DRV_SRC|DRV_TL_STOP|LB_REF|LB_TL)=/.test(l));
    const ctx = {};
    vm.runInNewContext(prefix.join('\n') + '\n' + src.slice(lbStart, lbEnd + lbEndMarker.length) + '\nthis.res = lbFoot(' + JSON.stringify(text) + ', true);', ctx);
    return { res: ctx.res, declCount: prefix.length };
  }

  for (const key of targets) {
    let baseErr = null;
    try { runLbFoot(baseLib, key, sampleL2); } catch (e) { baseErr = e; }
    assert(baseErr && baseErr.name === 'ReferenceError' && /LB_REF/.test(baseErr.message), `Base MAP[${key}] expected ReferenceError: LB_REF, got ${baseErr}`);

    const rL2 = runLbFoot(candLib, key, sampleL2);
    assert.strictEqual(rL2.declCount, 4);
    assert.deepStrictEqual([...rL2.res], ['L1', 'L2'], `Rev34-v2 MAP[${key}] L2 expected ['L1','L2'], got ${JSON.stringify(rL2.res)}`);

    const rStop = runLbFoot(candLib, key, sampleStop);
    assert.deepStrictEqual([...rStop.res], ['L1'], `Rev34-v2 MAP[${key}] stop-word expected ['L1'], got ${JSON.stringify(rStop.res)}`);
  }
  console.log('PASS T2: Base throws ReferenceError: LB_REF on all 3 Send Back Record MAPs; Rev 34 v2 returns [L1,L2] on Greek transliteration and [L1] on stop-word prose');
  console.log('\nALL REV 34 V2 (N4 ONLY) VERIFICATION TESTS PASSED (2/2).');
}

main();
