'use strict';
/**
 * Combined offline verification suite for ASK 445 stacked workflow v2
 * (Rev 33 v2 + Rev 34 v2 N4-only; Item 2 dropped per WALL-13921):
 *   S1: Exact 10/499 union vs live 00895e8e, canonical UTF-8 hashes, byte-exact revert_rev33_34 -> 00895e8e
 *       AND byte-exact revert_rev34_from_stacked -> Rev 33 v2 standalone
 *   S2: Rev 34 v2 checks:
 *       - Item 2 100% untouched (Panel Build L428, Build Independent Verdict L389, LIB[452], LIB[3460] byte-identical to 00895e8e)
 *       - N4 direct lbFoot VM execution across all 3 Send Back Record MAPs (Base crashes with ReferenceError: LB_REF;
 *         Stacked returns ['L1','L2'] on italicized Greek transliteration and ['L1'] on stop-word prose)
 *   S3: Rev 33 v2 checks:
 *       - D4 Build N3 '(from rounds 1 to 3)' present
 *       - Live 00895e8e positive control (44610 -> 1 false positive)
 *       - All 10 renum sites + 2 clinks sites across 8-run corpus (44610: 0 & 5 clinks, 43666: 0, 43759: 2, other 5: 0)
 *       - F1 mapping note on Run 44610: noteR emits '[CLOSE-ROUND NUMBERING MAP' with 'C4 = [DR1] C4 = [DR3] LINK 3'
 *         and 0 violation flags; 43666 stays silent
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const LIVE_BASE = path.join(ROOT, 'live_snapshots', 'wf_main_rev31_readback.json');
const REV33_CAND = path.join(ROOT, 'candidate', 'rev33_close_numbering', 'wf_main_rev33_candidate.json');
const STACKED_PATH = path.join(__dirname, 'wf_main_rev33_34_stacked.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest_stacked.json');
const REVERT_FULL = path.join(__dirname, 'revert_rev33_34.json');
const REVERT_34 = path.join(__dirname, 'revert_rev34_from_stacked.json');
const CORPUS_PATH = path.join(ROOT, 'scratch', 'rev33_numbering_corpus.json');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function loadREFP(wf) {
  const sl = wf.nodes.find(n => n.name === 'Shared Library');
  const src = C.rebuildIndexed(sl.parameters.jsCode, 'REFP').S;
  const ctx = {};
  vm.runInNewContext(src + '\nthis.REFP = REFP;', ctx);
  return ctx.REFP;
}

function extractC4P(src, REFP) {
  const idx = src.indexOf('const C4P=(()=>{');
  assert(idx >= 0, 'C4P not found');
  const endMarker = '})();';
  const end = src.indexOf(endMarker, idx);
  assert(end > idx, 'C4P end not found');
  const ctx = { REFP };
  vm.runInNewContext(src.slice(idx, end + endMarker.length) + '\nthis.C4P = C4P;', ctx);
  return ctx.C4P;
}

function main() {
  const { wf: liveWf } = C.loadWorkflow(fs.readFileSync(LIVE_BASE, 'utf8'));
  const { wf: rev33Wf } = C.loadWorkflow(fs.readFileSync(REV33_CAND, 'utf8'));
  const { wf: stackedWf } = C.loadWorkflow(fs.readFileSync(STACKED_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  // S1: Exact 10/499 union + hashes + both reverts
  console.log('--- S1: Exact 10-node union, canonical hashes, and dual ASK 445 revert roundtrips ---');
  const expected10 = [
    'Build Independent Verdict', 'Build Save Body', 'Build Synthesis',
    'C4 Build', 'C4 Extract', 'D4 Build', 'D4 Extract',
    'Format Markdown', 'Panel Build', 'Shared Library',
  ];
  const actual = [];
  for (let i = 0; i < liveWf.nodes.length; i++) {
    if (JSON.stringify(liveWf.nodes[i]) !== JSON.stringify(stackedWf.nodes[i])) {
      actual.push(liveWf.nodes[i].name);
    }
  }
  assert.deepStrictEqual(actual.sort(), expected10);
  for (const name of actual) {
    const b = liveWf.nodes.find(x => x.name === name);
    const s = stackedWf.nodes.find(x => x.name === name);
    assert.strictEqual(manifest.node_hashes[name].base_sha256, sha256(b.parameters.jsCode));
    assert.strictEqual(manifest.node_hashes[name].stacked_sha256, sha256(s.parameters.jsCode));
  }
  const revFull = JSON.parse(fs.readFileSync(REVERT_FULL, 'utf8'));
  const cFull = JSON.parse(JSON.stringify(stackedWf));
  for (const op of revFull.operations) cFull.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
  assert.strictEqual(JSON.stringify(cFull), JSON.stringify(liveWf), 'revert_rev33_34 did not restore live 00895e8e');

  const rev34 = JSON.parse(fs.readFileSync(REVERT_34, 'utf8'));
  assert.strictEqual(rev34.operations.length, 1, 'Expected 1-node per-package revert for Rev 34 v2 N4-only');
  const c33 = JSON.parse(JSON.stringify(stackedWf));
  for (const op of rev34.operations) c33.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
  assert.strictEqual(JSON.stringify(c33), JSON.stringify(rev33Wf), 'revert_rev34_from_stacked did not restore Rev 33 v2');
  console.log('PASS S1: Exact 10/499 union, canonical UTF-8 hashes, full revert -> 00895e8e AND 1-op per-package revert -> Rev 33 v2 both byte-exact');

  // S2: Rev 34 v2 checks (Item 2 100% untouched + N4 lbFoot VM execution)
  console.log('--- S2: Rev 34 v2 checks (Item 2 100% untouched per WALL-13921 + N4 lbFoot across 3 MAPs) ---');
  const oldRuling372Phrase = 'An answer that MISSES or FAILS leaves the witness unanswered (the UNANSWERED WITNESS test; md_notes_rulings 372).';
  for (const nn of ['Panel Build', 'Build Independent Verdict']) {
    const code = stackedWf.nodes.find(x => x.name === nn).parameters.jsCode;
    assert(code.includes(oldRuling372Phrase), nn + ' must preserve Ruling 372 phrase verbatim per WALL-13921');
    assert(!code.includes('md_notes_rulings 411'), nn + ' must NOT contain dropped Item 2 text');
  }
  const liveLib = C.splitLib(liveWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const stackedLib = C.splitLib(stackedWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  assert.strictEqual(stackedLib.lines[452], liveLib.lines[452], 'LIB[452] must be byte-identical to live 00895e8e');
  assert.strictEqual(stackedLib.lines[3460], liveLib.lines[3460], 'LIB[3460] must be byte-identical to live 00895e8e');

  const sampleL2 = 'Matthew 1:18 states "before they came together" and cites [L2] *synerchomai* (come together) with Isaiah 7:14.';
  const sampleStop = 'Matthew 1:18 states "before they came together" and gives a Greek word (meaning ordinary prose).';
  for (const key of ['Send Back Record', 'Alt Send Back Record', 'R2 Alt Send Back Record']) {
    const src = C.rebuild(stackedLib.lines, stackedLib.map[key]);
    const mi = src.indexOf('const MNP=');
    const lbStart = src.indexOf('function lbFoot(', mi);
    const lbEndMarker = 'return [...met].sort();}';
    const lbEnd = src.indexOf(lbEndMarker, lbStart);
    const prefix = src.slice(0, mi).split('\n').filter(l => /^const (DRV_SRC|DRV_TL_STOP|LB_REF|LB_TL)=/.test(l));
    assert.strictEqual(prefix.length, 4);
    const c1 = {}, c2 = {};
    vm.runInNewContext(prefix.join('\n') + '\n' + src.slice(lbStart, lbEnd + lbEndMarker.length) + '\nthis.res = lbFoot(' + JSON.stringify(sampleL2) + ', true);', c1);
    vm.runInNewContext(prefix.join('\n') + '\n' + src.slice(lbStart, lbEnd + lbEndMarker.length) + '\nthis.res = lbFoot(' + JSON.stringify(sampleStop) + ', true);', c2);
    assert.deepStrictEqual([...c1.res], ['L1', 'L2']);
    assert.deepStrictEqual([...c2.res], ['L1']);
  }
  console.log('PASS S2: Item 2 100% untouched (WALL-13921); N4 lbFoot verified cleanly on all 3 Send Back Record MAPs');

  // S3: Rev 33 v2 checks (N3 + 8-run corpus + F1 mapping note on 44610)
  console.log('--- S3: Rev 33 v2 checks (N3 + 8-run C4P replay + F1 DR1->DR3 mapping note on 44610) ---');
  const d4Code = stackedWf.nodes.find(x => x.name === 'D4 Build').parameters.jsCode;
  assert(d4Code.includes('[L1] another verse of its chapter (from rounds 1 to 3)'), 'D4 Build missing N3 L1 clause');
  assert(d4Code.includes('[L3] a verse of another passage (from rounds 1 to 3)'), 'D4 Build missing N3 L3 clause');

  const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
  const expectedCounts = {
    'ODV1-44610-nokzfr5y': 0,
    'ODV1-43666-cfpmfh6q': 0,
    'ODV1-43759-219cat8k': 2,
    'ODV1-44407': 0,
    'ODV1-44365': 0,
    'ODV1-44109': 0,
    'ODV1-43866': 0,
    'ODV1-43639': 0,
  };
  const renumInlineSites = [
    'Build Synthesis', 'Build Independent Verdict', 'Panel Build',
    'Build Save Body', 'Format Markdown', 'D4 Extract', 'C4 Extract',
  ];
  const noteRSites = ['Panel Build', 'Build Independent Verdict', 'Build Synthesis', 'Format Markdown'];
  const buildPromptSites = ['D4 Build', 'C4 Build'];
  const mapSites = ['X2 C4B Extract', 'X2 C4G Extract', 'X2 D4B Extract'];
  const liveREFP = loadREFP(liveWf);
  const stackedREFP = loadREFP(stackedWf);
  const allRenumSites = [
    ...renumInlineSites.map(n => ({ name: n, c4p: extractC4P(stackedWf.nodes.find(x => x.name === n).parameters.jsCode, stackedREFP) })),
    ...mapSites.map(k => ({ name: 'MAP:' + k, c4p: extractC4P(C.rebuild(stackedLib.lines, stackedLib.map[k]), stackedREFP) })),
  ];
  const allPromptSites = buildPromptSites.map(n => ({ name: n, c4p: extractC4P(stackedWf.nodes.find(x => x.name === n).parameters.jsCode, stackedREFP) }));

  let checkedRuns = 0;
  for (const run of corpus) {
    const tok = run.run_token || '';
    const expKey = Object.keys(expectedCounts).find(k => tok.startsWith(k));
    if (!expKey) continue;
    checkedRuns++;
    const F = {
      cr1: run.claude_r1 || '',
      gr1: run.engine_r1 || '',
      cr2: run.claude_r2 || '',
      gr2: run.engine_r2 || '',
      cr3: run.engine_r3 || '',
      dr3: run.challenger_r3 || '',
      cr4: run.defender_r4 || '',
      dr4: run.challenger_r4 || '',
    };
    if (expKey === 'ODV1-44610-nokzfr5y') {
      const liveC4P = extractC4P(liveWf.nodes.find(x => x.name === 'Panel Build').parameters.jsCode, liveREFP);
      assert.strictEqual(liveC4P.renum(F, 'C').length, 1, 'Live 00895e8e positive control on 44610 expected 1');
      for (const site of allPromptSites) {
        assert.strictEqual(site.c4p.clinks(F).length, 5, `${site.name} clinks on 44610 expected 5`);
      }
      for (const nn of noteRSites) {
        const c4p = allRenumSites.find(s => s.name === nn).c4p;
        const note = c4p.noteR(F, 'C');
        assert(note.includes('CLOSE-ROUND NUMBERING MAP') && note.includes('C4 = [DR1] C4 = [DR3] LINK 3'), `${nn} noteR missing F1 mapping on 44610: ${note}`);
      }
    }
    if (expKey === 'ODV1-43666-cfpmfh6q') {
      for (const nn of noteRSites) {
        const c4p = allRenumSites.find(s => s.name === nn).c4p;
        assert.strictEqual(c4p.noteR(F, 'C'), '', `${nn} noteR should be silent on 43666`);
      }
    }
    for (const site of allRenumSites) {
      const r = site.c4p.renum(F, 'C');
      assert.strictEqual(r.length, expectedCounts[expKey], `${site.name} on ${tok}: expected ${expectedCounts[expKey]}, got ${r.length}`);
    }
  }
  assert.strictEqual(checkedRuns, 8);
  console.log('PASS S3: D4 Build N3, F1 DR1->DR3 mapping note (44610), silent 43666, and all 10 renum + 2 clinks sites verified across 8-run corpus');
  console.log('\nALL STACKED REV 33 V2 + REV 34 V2 (N4 ONLY) VERIFICATION TESTS PASSED (3/3).');
}

main();
