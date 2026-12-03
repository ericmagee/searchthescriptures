'use strict';
/**
 * Combined offline verification suite for ASK 445 stacked workflow (Rev 33 + Rev 34):
 *   S1: Exact 10/499 node union vs live 00895e8e, canonical UTF-8 hashes, byte-exact revert_rev33_34 -> 00895e8e
 *       AND byte-exact revert_rev34_from_stacked -> wf_main_rev33_candidate.json
 *   S2: Rev 34 checks (T2 symmetric Ruling 372/411 prompts, T3 Run 44610 Neon replay on LIB[452]/LIB[3460]
 *       verbatim & [L4]-stripped + Ruling 421 C5 negative test, T4 direct lbFoot VM execution on all 3 Send Back Record MAPs)
 *   S3: Rev 33 checks (all 10 C4P sites across 8-run corpus: 44610 1->0, 43666 0->0, 43759 2->2, other 5 runs 0->0;
 *       plus D4 Build N3 '(from rounds 1 to 3)' present)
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
const NEON_PATH = path.join(ROOT, 'inputs', 'run_44610', 'judge_34_early_alt_neon_reasoning.txt');
const CORPUS_PATH = path.join(ROOT, 'scratch', 'rev33_numbering_corpus.json');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function extractUnxAcFail(libLine) {
  const idx = libLine.indexOf('function unxAcFail(');
  assert(idx >= 0);
  const end = libLine.indexOf('return f>0&&m===0;}', idx);
  assert(end >= 0);
  const ctx = {};
  vm.runInNewContext(libLine.slice(idx, end + 'return f>0&&m===0;}'.length) + '\nthis.fn = unxAcFail;', ctx);
  return ctx.fn;
}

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
  // Full revert -> live 00895e8e
  const revFull = JSON.parse(fs.readFileSync(REVERT_FULL, 'utf8'));
  const cFull = JSON.parse(JSON.stringify(stackedWf));
  for (const op of revFull.operations) cFull.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
  assert.strictEqual(JSON.stringify(cFull), JSON.stringify(liveWf), 'revert_rev33_34 did not restore live 00895e8e');

  // Per-package revert (Rev 34 off stacked -> Rev 33)
  const rev34 = JSON.parse(fs.readFileSync(REVERT_34, 'utf8'));
  const c33 = JSON.parse(JSON.stringify(stackedWf));
  for (const op of rev34.operations) c33.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
  assert.strictEqual(JSON.stringify(c33), JSON.stringify(rev33Wf), 'revert_rev34_from_stacked did not restore Rev 33');
  console.log('PASS S1: Exact 10/499 union, canonical UTF-8 hashes, full revert -> 00895e8e AND per-package revert -> Rev 33 both byte-exact');

  // S2: Rev 34 checks on stacked workflow
  console.log('--- S2: Rev 34 checks (Ruling 372/411 prompts, Run 44610 Neon LIB[452]/LIB[3460], N4 lbFoot) ---');
  const newPhrase = 'An answer that is ANSWER: NONE, NOT COUNTED, or MISSES (the holding side never answered, never engaged the meaning pressed, or gave a barred absence form under ruling 421) leaves the witness unanswered (the UNANSWERED WITNESS test; md_notes_rulings 372) and may be counted UNEXHIBITED. By contrast, an answer that engages the witness with a counted layer but FAILS by meaning (its own layers do not carry the meaning claimed) is NOT UNEXHIBITED: do not count it as UNEXHIBITED in CONCEDED LINKS; grade the link FORCED (LINK BROKEN) in your verdict and reason instead (md_notes_rulings 411).';
  for (const nn of ['Panel Build', 'Build Independent Verdict']) {
    const code = stackedWf.nodes.find(x => x.name === nn).parameters.jsCode;
    assert(code.includes(newPhrase), nn + ' missing Ruling 372/411 prompt in stacked');
    assert(!code.includes('An answer that MISSES or FAILS leaves the witness unanswered'), nn + ' still has old prompt');
  }

  const neonRaw = fs.readFileSync(NEON_PATH, 'utf8');
  const neonNoL4 = neonRaw.replace(/\[L4\]/g, 'assertion');
  const stackedLib = C.splitLib(stackedWf.nodes.find(x => x.name === 'Shared Library').parameters.jsCode);
  for (const lineNo of [452, 3460]) {
    const fn = extractUnxAcFail(stackedLib.lines[lineNo]);
    for (const ref of ['Matthew 1:18', 'Matthew 1:25', 'Matthew 1:20']) {
      assert.strictEqual(fn(neonRaw, ref, 'CR3'), false);
      assert.strictEqual(fn(neonNoL4, ref, 'CR3'), false);
    }
    for (const ref of ['Luke 1:35', 'Matthew 1:16']) assert.strictEqual(fn(neonRaw, ref, 'CR3'), true);
    for (const ref of ['Acts 2:30', 'Luke 1:27']) assert.strictEqual(fn(neonRaw, ref, 'DR3'), true);
  }
  const sampleBlock = 'Matthew 1:18 states "before they came together" and cites [L2] gennao (beget) with Isaiah 7:14.';
  for (const key of ['Send Back Record', 'Alt Send Back Record', 'R2 Alt Send Back Record']) {
    const src = C.rebuild(stackedLib.lines, stackedLib.map[key]);
    const mi = src.indexOf('const MNP=');
    const lbStart = src.indexOf('function lbFoot(', mi);
    const lbEndMarker = 'return [...met].sort();}';
    const lbEnd = src.indexOf(lbEndMarker, lbStart);
    const prefix = src.slice(0, mi).split('\n').filter(l => /^const (DRV_SRC|DRV_TL_STOP|LB_REF|LB_TL)=/.test(l));
    assert.strictEqual(prefix.length, 4);
    const ctx = {};
    vm.runInNewContext(prefix.join('\n') + '\n' + src.slice(lbStart, lbEnd + lbEndMarker.length) + '\nthis.res = lbFoot(' + JSON.stringify(sampleBlock) + ', true);', ctx);
    assert(Array.isArray(ctx.res) && ctx.res.includes('L1') && ctx.res.includes('L2'));
  }
  console.log('PASS S2: All Rev 34 checks pass on stacked workflow');

  // S3: Rev 33 checks (N3 + 8-run C4P corpus across all 10 C4P sites)
  console.log('--- S3: Rev 33 checks (D4 Build N3 + 8-run C4P replay across all 10 sites) ---');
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
  const buildPromptSites = ['D4 Build', 'C4 Build'];
  const mapSites = ['X2 C4B Extract', 'X2 C4G Extract', 'X2 D4B Extract'];
  const liveREFP = loadREFP(liveWf);
  const stackedREFP = loadREFP(stackedWf);
  const allRenumSites = [
    ...renumInlineSites.map(n => ({ name: n, c4p: extractC4P(stackedWf.nodes.find(x => x.name === n).parameters.jsCode, stackedREFP) })),
    ...mapSites.map(k => ({ name: 'MAP:' + k, c4p: extractC4P(C.rebuild(stackedLib.lines, stackedLib.map[k]), stackedREFP) })),
  ];
  const allPromptSites = buildPromptSites.map(n => ({ name: n, c4p: extractC4P(stackedWf.nodes.find(x => x.name === n).parameters.jsCode, stackedREFP) }));
  assert.strictEqual(allRenumSites.length, 10);
  assert.strictEqual(allPromptSites.length, 2);
  let checkedRuns = 0;
  for (const run of corpus) {
    const tok = run.run_token || run.token || '';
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
    assert(F.gr1.length > 100 && F.dr3.length > 100 && F.dr4.length > 100, 'Empty round text on ' + tok);
    if (expKey === 'ODV1-44610-nokzfr5y') {
      // Positive control: live 00895e8e MUST flag 1 false positive on 44610
      const liveC4P = extractC4P(liveWf.nodes.find(x => x.name === 'Panel Build').parameters.jsCode, liveREFP);
      const liveR = liveC4P.renum(F, 'C');
      const liveGot = Array.isArray(liveR) ? liveR.length : (liveR && Array.isArray(liveR.m) ? liveR.m.length : 0);
      assert.strictEqual(liveGot, 1, 'Live 00895e8e positive control on 44610 expected 1, got ' + liveGot);
    }
    for (const site of allRenumSites) {
      const r = site.c4p.renum(F, 'C');
      const got = Array.isArray(r) ? r.length : (r && Array.isArray(r.m) ? r.m.length : 0);
      assert.strictEqual(got, expectedCounts[expKey], `${site.name} on ${tok}: expected ${expectedCounts[expKey]}, got ${got}`);
    }
    if (expKey === 'ODV1-44610-nokzfr5y') {
      for (const site of allPromptSites) {
        const cl = site.c4p.clinks(F);
        assert.strictEqual(cl.length, 5, `${site.name} clinks on 44610 expected 5, got ${cl.length}`);
      }
    }
  }
  assert.strictEqual(checkedRuns, 8, 'Expected 8 corpus runs checked, got ' + checkedRuns);
  console.log('PASS S3: D4 Build N3 verified & all 10 renum sites + 2 build clinks sites match 8-run corpus (44610: 0 & 5 clinks, 43666: 0, 43759: 2, other 5: 0)');
  console.log('\nALL STACKED REV 33 + REV 34 VERIFICATION TESTS PASSED (3/3).');
}

main();
