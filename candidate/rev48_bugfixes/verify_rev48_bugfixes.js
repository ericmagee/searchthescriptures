#!/usr/bin/env node
/**
 * Comprehensive Self-Contained Deterministic VM Verification Suite for
 * REV48-BUGFIXES-OFFLINE-CANDIDATE.
 *
 * Strictly uses self-contained fixtures inside candidate/rev48_bugfixes/fixtures/
 * plus live_snapshots/* and candidate/rev48_bugfixes/* (ZERO untracked repo paths).
 * Executes actual rebuilt Shared Library & node jsCode in Node.js vm for BOTH
 * Base (live Main Rev 47 v2) and Candidate (offline Main Rev 48) across Suites 0..5.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev47_v2_readback.json');
const CHILD_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev48_bugfixes.json');
const REPORT_PATH = path.join(__dirname, 'wf_main_rev48_bugfixes.report.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev48_bugfixes.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');

const { splitLib, rebuild, libSha16, mapSha16 } = require(path.join(ROOT, 'tools', 'libcore'));

let passed = 0;
let failed = 0;
const asyncTests = [];

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ' -> ' + detail : ''}`);
  }
}

function readFixJson(name) {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf8'));
}

function getNodeCode(wf, name) {
  const w = wf.workflow || wf;
  const n = w.nodes.find(x => x.name === name);
  if (!n || !n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}

function pyCanonMd5(wfObj, fullParams = false) {
  const wf = wfObj.workflow || wfObj;
  const items = wf.nodes.map(n => [
    n.name,
    n.type || null,
    fullParams ? (n.parameters || {}) : ((n.parameters || {}).jsCode || ''),
  ]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] || '') < (b[1] || '') ? -1 : (a[1] || '') > (b[1] || '') ? 1 : 0));
  const pySort = o => {
    if (Array.isArray(o)) return '[' + o.map(pySort).join(', ') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ': ' + pySort(o[k])).join(', ') + '}';
    return JSON.stringify(o);
  };
  const payload = pySort({ connections: wf.connections || {}, nodes: items });
  return crypto.createHash('md5').update(payload, 'utf8').digest('hex');
}

function applyRevertDoc(wf, doc) {
  const out = JSON.parse(JSON.stringify(wf));
  const w = out.workflow || out;
  const byName = new Map(w.nodes.map(n => [n.name, n]));
  for (const item of doc.main.nodes) {
    byName.get(item.node).parameters.jsCode = item.base_jsCode;
  }
  return out;
}

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const childWf = JSON.parse(fs.readFileSync(CHILD_PATH, 'utf8'));
const reportDoc = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const patchDoc = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));

const baseParts = splitLib(getNodeCode(baseWf, 'Shared Library'));
const candParts = splitLib(getNodeCode(candWf, 'Shared Library'));

const fix45733 = readFixJson('run45733_rounds_and_rows.json');
const jud45733 = readFixJson('run45733_judgments.json');
const fix45685 = readFixJson('run45685_kfcr3_and_rounds.json');

// ============================================================================
// SUITE 0: Structural Integrity, Stacked ASK 445 Reversibility (5->0) & Hygiene
// ============================================================================
console.log('=== Suite 0: Structural Integrity, Stacked ASK 445 Reversibility (6->0) & Hygiene ===');
{
  const bw = baseWf.workflow || baseWf;
  const cw = candWf.workflow || candWf;
  const expLibLines = [286, 514, 701, 1212, 1311, 1424, 1426, 1477, 2277, 2674, 2918, 3897];
  const patchLibLines = Array.from(new Set(patchDoc.ops.filter(o => o.target === 'lib').map(o => o.lib_index))).sort((a, b) => a - b);

  check('S0-1: Node count == 508 and node order identical',
    bw.nodes.length === 508 && cw.nodes.length === 508 &&
    JSON.stringify(bw.nodes.map(n => n.name)) === JSON.stringify(cw.nodes.map(n => n.name)));
  check('S0-2: Connections 100% identical',
    JSON.stringify(bw.connections) === JSON.stringify(cw.connections));
  check('S0-3: Exact 12 LIB lines changed matching patch_rev48_bugfixes.json', (() => {
    const ch = [];
    for (let i = 0; i < baseParts.lines.length; i++) if (baseParts.lines[i] !== candParts.lines[i]) ch.push(i);
    return JSON.stringify(ch) === JSON.stringify(expLibLines) && JSON.stringify(ch) === JSON.stringify(patchLibLines);
  })());
  check('S0-4: LIB length stayed 3953 and sha16 matches manifest',
    candParts.lines.length === 3953 &&
    libSha16(candParts.lines) === manifest.candidate.lib_sha16 &&
    mapSha16(candParts.map, 'engine') === manifest.candidate.map_sha16_engine);

  const expChangedNodes = [
    'Build Save Body',
    'Close Batch Rest Prep',
    'Close Batch Split',
    'Close Enforcer Build',
    'Close Enforcer Record',
    'Close Group Retry Build',
    'Init with Guards',
    'Judge Contradiction Build',
    'Judge Contradiction Record',
    'Resolve Seats',
    'Shared Library',
  ];
  const changedNodes = cw.nodes.filter((n, i) => JSON.stringify(n) !== JSON.stringify(bw.nodes[i])).map(n => n.name).sort();
  check('S0-5: Exact 11 nodes changed (10 Code nodes + Shared Library)',
    JSON.stringify(changedNodes) === JSON.stringify(expChangedNodes),
    JSON.stringify(changedNodes));

  let compileErr = null;
  try {
    for (const k of Object.keys(candParts.map)) {
      const s = rebuild(candParts.lines, candParts.map[k]);
      new vm.Script(`(async function(){ ${s} })()`);
    }
    for (const nm of expChangedNodes.filter(x => x !== 'Shared Library')) {
      new vm.Script(`(async function(){ ${getNodeCode(candWf, nm)} })()`);
    }
  } catch (e) {
    compileErr = String(e && e.message || e);
  }
  check('S0-6: All 82 MAP entries and all 10 changed Code nodes compile cleanly', compileErr === null, compileErr || '');

  const chInner = childWf.workflow || childWf;
  let childErr = null;
  let childStubs = 0;
  try {
    for (const nd of chInner.nodes) {
      const js = nd.parameters && nd.parameters.jsCode;
      if (typeof js !== 'string' || !js.includes('/*LIB*/')) continue;
      const km = js.match(/const __K\s*=\s*['"]([^'"]+)['"]/);
      if (km && candParts.map[km[1]]) {
        const rebuilt = rebuild(candParts.lines, candParts.map[km[1]]);
        if (rebuilt.length !== candParts.map[km[1]].n) throw new Error(`${nd.name} rebuild length mismatch`);
        childStubs++;
      }
      new vm.Script(`(async function(){ ${js} })()`);
    }
  } catch (e) {
    childErr = String(e && e.message || e);
  }
  check('S0-7: Child workflow requires 0 edits and all stubs compile cleanly', childErr === null && childStubs > 0, `${childStubs} stubs; err=${childErr}`);

  const baseMd5 = pyCanonMd5(baseWf, false);
  const candMd5 = pyCanonMd5(candWf, false);
  check('S0-8: Manifest base and candidate canon_md5 match',
    baseMd5 === manifest.base.canon_md5 && candMd5 === manifest.candidate.canon_md5,
    `base=${baseMd5} cand=${candMd5}`);

  const revAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_rev48_bugfixes.json'), 'utf8'));
  const opsAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'ops_rev48_bugfixes.json'), 'utf8'));
  check('S0-9: Single-step revert & forward ops roundtrip exact canon_md5',
    pyCanonMd5(applyRevertDoc(candWf, revAll), false) === baseMd5 &&
    pyCanonMd5(applyRevertDoc(baseWf, opsAll), false) === candMd5);

  let cur = JSON.parse(JSON.stringify(candWf));
  let stackOk = manifest.ops_and_reverts.stacked_per_bug_reverts.length === 6;
  for (const step of manifest.ops_and_reverts.stacked_per_bug_reverts) {
    const doc = JSON.parse(fs.readFileSync(path.join(__dirname, step.revert_file), 'utf8'));
    cur = applyRevertDoc(cur, doc);
    if (pyCanonMd5(cur, false) !== step.canon_md5 || pyCanonMd5(cur, true) !== step.full_params_canon_md5) {
      stackOk = false;
      console.error('Stacked mismatch at', step.revert_file);
    }
  }
  check('S0-10: Stacked ASK 445 reverts 6->5->4->3->2->1->0 exact canon & full_params MD5s',
    stackOk && pyCanonMd5(cur, false) === baseMd5);

  let hygOk = true;
  const hygFiles = ['patch_rev48_bugfixes.json', 'build_rev48_bugfixes.py', 'verify_rev48_bugfixes.js', 'README.md', 'manifest.json', 'wf_main_rev48_bugfixes.report.json'];
  for (const fn of hygFiles) {
    const fp = path.join(__dirname, fn);
    if (!fs.existsSync(fp)) { hygOk = false; continue; }
    const buf = fs.readFileSync(fp);
    const txt = buf.toString('utf8');
    if (buf.includes('\r\n') || txt.includes('\u2014') || txt.includes('\u2013')) hygOk = false;
    if (/c:\\\\?Users\\\\?[a-z]+/i.test(txt)) hygOk = false;
  }
  const vSrc = fs.readFileSync(__filename, 'utf8');
  const codeBody = vSrc.split('\n').slice(12).filter(l => !l.includes('untrackedRefCheck')).join('\n');
  const untrackedRefCheck = /['"`][^'"`\n]*(?:inputs|scratch)[/\\][^'"`\n]*['"`]/i.test(codeBody);
  check('S0-11: Static hygiene (em=0, en=0, crlf=0, 0 username leaks) & self-contained fixtures',
    hygOk && !untrackedRefCheck && !reportDoc.base.includes(':') && !reportDoc.patch.includes(':'));

  // 04.0 NO REASONING FIELD: verify no reasoning/thinking/effort params added anywhere
  const reasoningDiff = cw.nodes.filter((n, i) => {
    const bStr = JSON.stringify(bw.nodes[i].parameters || {});
    const cStr = JSON.stringify(n.parameters || {});
    if (bStr === cStr) return false;
    const rc = s => (s.match(/reasoning_effort|thinking_budget|"reasoning"/g) || []).length;
    return rc(cStr) !== rc(bStr);
  });
  check('S0-12: 04.0 NO REASONING FIELD respected (0 reasoning parameter deltas)', reasoningDiff.length === 0);
}

// ============================================================================
// SUITE 1: REV48-NEW45733-2 (pkgECS / pkgECB Close-Con Scoping)
// ============================================================================
console.log('=== Suite 1: REV48-NEW45733-2 (pkgECS/pkgECB LIB[2918] __ecC Scoping) ===');
{
  function loadEcHelpers(wf, ccEntries, saidMap) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const sbbSrc = rebuild(parts.lines, parts.map['Send Back Build']);
    const cutIdx = sbbSrc.indexOf('const MAX=60;');
    const prelude = sbbSrc.slice(0, cutIdx);
    const ctx = {
      $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }),
      $input: { all: () => [], first: () => ({ json: {} }) },
    };
    // Extract __RL + ri6Col2024 + __ecC + __ecb cleanly without executing Send Back Build's n8n $() fetches
    const rlCode = rebuild(parts.lines, parts.map['__RL']);
    const ri6Line = parts.lines.find(l => l.includes('function ri6Col2024'));
    const ri5RdLine = parts.lines.find(l => l.includes('function ri5Rd2024'));
    const ecCode = parts.lines[2918] + '\n' + parts.lines[2919];
    const runCtx = { __cc: new Set(ccEntries), said: saidMap };
    vm.runInNewContext('const __RL=' + rlCode.replace(/^[\s\S]*?const __RL=/, '') + '\n' + ri5RdLine + '\n' + ri6Line + '\n' + ecCode + '\nthis.__ecC=__ecC;this.__ecb=__ecb;', runCtx);
    return { __ecC: runCtx.__ecC, __ecb: runCtx.__ecb, hasPrelude: prelude.length > 0 };
  }

  const r70151 = fix45733.enforcer_rows.find(r => r.id === 70151); // qwen4max stamped close-con
  const r70152 = fix45733.enforcer_rows.find(r => r.id === 70152); // sol stamped close-con
  const r70153 = fix45733.enforcer_rows.find(r => r.id === 70153); // sol stamped close-con
  const r70154 = fix45733.enforcer_rows.find(r => r.id === 70154); // grok unstamped D3 vs C4
  const r70089 = fix45733.enforcer_rows.find(r => r.id === 70089); // grok FORCED: D3 vs C4

  const saidMap = {
    grok: jud45733.seats.grok.reasoning,
    qwen4max: r70151.flagged_line,
    sol: r70152.flagged_line + '\n' + r70153.flagged_line,
  };
  const ecBase = loadEcHelpers(baseWf, ['DEFENDER 3'], saidMap);
  const ecCand = loadEcHelpers(candWf, ['DEFENDER 3'], saidMap);

  check('S1-1(70154): Base __ecC falsely matches grok unstamped D3 vs C4; Cand __ecC returns null (pkgECS will NOT skip)',
    ecBase.__ecC(r70154.flagged_line) === 'D3 VS C4' && ecCand.__ecC(r70154.flagged_line) === null,
    `base=${ecBase.__ecC(r70154.flagged_line)} cand=${ecCand.__ecC(r70154.flagged_line)}`);

  check('S1-2(70089/70155): Base __ecb falsely suppresses grok FORCED: D3 vs C4; Cand __ecb returns false (send-back NOT suppressed)',
    ecBase.__ecb('grok', r70089.flagged_line) === true && ecCand.__ecb('grok', r70089.flagged_line) === false,
    `base=${ecBase.__ecb('grok', r70089.flagged_line)} cand=${ecCand.__ecb('grok', r70089.flagged_line)}`);

  check('S1-3(70151/70152/70153): Negative control -- stamped close-con lines on qwen4max & sol STILL matched by Cand __ecC and __ecb',
    ecCand.__ecC(r70151.flagged_line) !== null &&
    ecCand.__ecC(r70152.flagged_line) !== null &&
    ecCand.__ecC(r70153.flagged_line) !== null &&
    ecCand.__ecb('qwen4max', r70151.flagged_line) === true &&
    ecCand.__ecb('sol', r70152.flagged_line) === true);

  // Additional adversarial controls: parenthesized (AUDIT: ...), wrong link number, non-AUDIT prose
  const parenStamped = 'D3 vs C4 (Luke 3:23): DEFENDER LINK BROKEN (AUDIT: LINK 3 BROKEN BY A CONFIRMED CLOSING CONTRADICTION -- DEFENDER -- test)';
  const wrongLinkNum = 'D3 vs C4 (Luke 3:23): DEFENDER LINK BROKEN [AUDIT: LINK 4 BROKEN BY A CONFIRMED CLOSING CONTRADICTION -- DEFENDER -- test]';
  const keystoneLine = 'KEYSTONE: D3 -- BROKEN -- LINK 3 BROKEN BY A CONFIRMED CLOSING CONTRADICTION';
  check('S1-4: Adversarial controls -- paren-stamped matches, wrong link num rejected, KEYSTONE close-con still protected',
    ecCand.__ecC(parenStamped) === 'D3 VS C4' &&
    ecCand.__ecC(wrongLinkNum) === null &&
    ecCand.__ecb('grok', keystoneLine) === true);
}

// ============================================================================
// SUITE 2: REV48-NEW45733-3 (RETRACTED: FORCED <Dn> vs <Cm>. in RL, E-APPLY, pkgECF)
// ============================================================================
console.log('=== Suite 2: REV48-NEW45733-3 (RL P.RETRACTED + E-APPLY + pkgECF) ===');
{
  function loadRlAndSbApply(wf) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const grSrc = rebuild(parts.lines, parts.map['Gate Record']);
    // Extract everything up to the main Gate Record execution statement
    const cutIdx = grSrc.indexOf('const GB=');
    const libCode = cutIdx > 0 ? grSrc.slice(0, cutIdx) : grSrc;
    const ctx = { $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }) };
    vm.runInNewContext(libCode + '\nthis.__RL=__RL;this.sbApply2024=sbApply2024;this.ri5Rt2024=ri5Rt2024;', ctx);
    return ctx;
  }

  function loadEnf428Cure(wf) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const sbrSrc = rebuild(parts.lines, parts.map['Send Back Record']);
    const i1 = sbrSrc.indexOf("const PASS=$('Judge Enforcer Record')");
    const i2 = sbrSrc.indexOf('function ackFoot2024');
    const i3 = sbrSrc.indexOf('function vp1Oor2024');
    const wnLine = parts.lines.find(l => l.includes('function wnOff390')) || 'const wnOff390=s=>s;';
    const libCode = wnLine + '\n' + sbrSrc.slice(0, i1) + '\n' + sbrSrc.slice(i2, i3);
    const ctx = { $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }) };
    vm.runInNewContext(libCode + '\nthis.enf428Cure=enf428Cure;', ctx);
    return ctx.enf428Cure;
  }

  const rlBase = loadRlAndSbApply(baseWf);
  const rlCand = loadRlAndSbApply(candWf);
  const ecfBase = loadEnf428Cure(baseWf);
  const ecfCand = loadEnf428Cure(candWf);

  // 2a. Direct __RL.readLine tests (including V085-1 parity cases)
  const bS3 = rlBase.__RL.readLine('RETRACTED: FORCED D1 vs C3.');
  const cS3 = rlCand.__RL.readLine('RETRACTED: FORCED D1 vs C3.');
  const cS5 = rlCand.__RL.readLine('RETRACTED: FORCED D6 vs C3.');
  const cS5Why = rlCand.__RL.readLine('RETRACTED: FORCED D6 vs C3. -- Acts 21:22');
  const cLeg = rlCand.__RL.readLine('RETRACTED: K-G4 D1 vs C3 -- legacy rule prefix');
  const cKfcr3 = rlCand.__RL.readLine('RETRACTED: K-FCR3 D3 vs C4');
  const cTrail = rlCand.__RL.readLine('RETRACTED: D1 vs C3 replacement forced line. -- trailing suffix');
  const cCom = rlCand.__RL.readLine('RETRACTED: FORCED (Commitment 3): D1 vs C3.');
  const cBad = rlCand.__RL.readLine('RETRACTED: no pair here at all');

  check('S2-1(RL/70274/70275): Base __RL rejects RETRACTED: FORCED D1 vs C3.; Cand parses bare, with reason, legacy K-*, trailing suffix, and Commitment',
    bS3.form === null && bS3.code === 'MALFORMED_RETRACTED' &&
    cS3.form === 'RETRACTED' && cS3.f.pair === 'D1 vs C3' && cS3.f.reason === '' &&
    cS5.form === 'RETRACTED' && cS5.f.pair === 'D6 vs C3' && cS5.f.reason === '' &&
    cS5Why.form === 'RETRACTED' && cS5Why.f.pair === 'D6 vs C3' && cS5Why.f.reason === 'Acts 21:22' &&
    cLeg.form === 'RETRACTED' && cLeg.f.pair === 'D1 vs C3' && cLeg.f.reason === 'legacy rule prefix' &&
    cKfcr3.form === 'RETRACTED' && cKfcr3.f.pair === 'D3 vs C4' && cKfcr3.f.reason === '' &&
    cTrail.form === 'RETRACTED' && cTrail.f.pair === 'D1 vs C3' && cTrail.f.reason === 'trailing suffix' &&
    cCom.form === 'RETRACTED' && cCom.f.pair === 'D1 vs C3' && cCom.f.reason === '' &&
    cBad.form === null && cBad.code === 'MALFORMED_RETRACTED',
    JSON.stringify({ bS3, cS3, cS5Why, cBad }));

  // 2b. Real sol 1345 S3 (#70239) & S5 (#70241) through REAL enf428Cure (pkgECF)
  const r70239 = fix45733.enforcer_rows.find(r => r.id === 70239);
  const r70241 = fix45733.enforcer_rows.find(r => r.id === 70241);
  const itS3 = { rule: 'E-COL', item: r70239.item, line: r70239.flagged_line };
  const itS5 = { rule: 'E-COL', item: r70241.item, line: r70241.flagged_line };
  const ansS3 = { ans: 'CHANGE', to: 'RETRACTED: FORCED D1 vs C3.', why: 'The regraded collision no longer supports a forced-link line.' };
  const ansS5 = { ans: 'CHANGE', to: 'RETRACTED: FORCED D6 vs C3.', why: 'The regraded collision no longer supports a forced-link line.' };

  const ecfS3B = ecfBase(itS3, ansS3, fix45733.rounds, null);
  const ecfS3C = ecfCand(itS3, ansS3, fix45733.rounds, null);
  const ecfS5B = ecfBase(itS5, ansS5, fix45733.rounds, null);
  const ecfS5C = ecfCand(itS5, ansS5, fix45733.rounds, null);

  check('S2-2(pkgECF/70239/70241): Base fails sol S3/S5 ("the line names no answering side"); Cand returns CURED ("CHANGE TO RETRACTED")',
    ecfS3B.status === 'UNCURED' && /names no answering side/.test(ecfS3B.why) &&
    ecfS5B.status === 'UNCURED' && /names no answering side/.test(ecfS5B.why) &&
    ecfS3C.status === 'CURED' && ecfS3C.why === 'CHANGE TO RETRACTED' &&
    ecfS5C.status === 'CURED' && ecfS5C.why === 'CHANGE TO RETRACTED',
    JSON.stringify({ ecfS3B, ecfS3C, ecfS5B, ecfS5C }));

  // Negative control on pkgECF: non-retraction CHANGE TO keeping FORCED without quotes still fails pkgECF
  const ansKeepForced = { ans: 'CHANGE', to: 'FORCED: D1 vs C3 -- ANSWER [CR4]: "short" -- FAILS: "short"', why: 'still forced' };
  const ecfNeg = ecfCand(itS3, ansKeepForced, fix45733.rounds, null);
  check('S2-3(pkgECF neg): Non-retraction CHANGE TO keeping FORCED still verified by pkgECF (UNCURED when quotes missing)',
    ecfNeg.status === 'UNCURED' && !/names no answering side/.test(ecfNeg.why),
    JSON.stringify(ecfNeg));

  // 2c. Real sol 1345 S3 & S5 through REAL sbApply2024 (E-APPLY) -- both exact-match `o` AND missing-`o` fallback!
  const solRaw = [
    'CONCEDED LINKS: 0 -- none counted.',
    'CHALLENGER CONCEDED LINKS: 0 -- none counted.',
    'D1 vs C3 (Matthew 1:18): UNDERDETERMINED -- regraded.',
    r70239.flagged_line,
    'D6 vs C3 (Matthew 1:18): UNDERDETERMINED -- regraded.',
    r70241.flagged_line,
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: UNDERDETERMINED',
  ].join('\n');
  const sbIts = [
    { sid: 'S3', ans: 'CHANGE', rule: 'E-COL', item: 'COLLISION D1 vs C3', line: r70239.flagged_line, to: 'RETRACTED: FORCED D1 vs C3.' },
    { sid: 'S5', ans: 'CHANGE', rule: 'E-COL', item: 'COLLISION D6 vs C3', line: r70241.flagged_line, to: 'RETRACTED: FORCED D6 vs C3.' },
  ];
  const appB = rlBase.sbApply2024('sol', solRaw, {}, sbIts, fix45733.rounds);
  const appC = rlCand.sbApply2024('sol', solRaw, {}, sbIts, fix45733.rounds);

  check('S2-4(E-APPLY/70274/70275): Base marks sol S3 & S5 NOT APPLIED (pkgFRM); Cand applies cleanly and removes both FORCED lines',
    appB.items.filter(x => x.kind === 'NOT APPLIED').length === 2 &&
    appC.items.filter(x => x.kind === 'NOT APPLIED').length === 0 &&
    !appC.text.includes('FORCED: D1 vs C3') && !appC.text.includes('FORCED: D6 vs C3'),
    JSON.stringify({ baseNotApp: appB.items, candNotApp: appC.items }));

  // Missing-o fallback path (LIB[1424]) + negative control with trailing prose (__rtH)
  const sbMissingO = [
    { sid: 'S3', ans: 'CHANGE', rule: 'E-COL', item: 'COLLISION D1 vs C3', line: 'FORCED: D1 vs C3 -- slightly truncated flagged line not verbatim in text', to: 'RETRACTED: FORCED D1 vs C3.' },
  ];
  const appMissC = rlCand.sbApply2024('sol', solRaw, {}, sbMissingO, fix45733.rounds);
  const sbTrailingProse = [
    { sid: 'S9', ans: 'CHANGE', rule: 'E-COL', item: 'COLLISION D1 vs C3', line: r70239.flagged_line, to: 'RETRACTED: FORCED D1 vs C3 -- extra prose not allowed here' },
  ];
  const appProseC = rlCand.sbApply2024('sol', solRaw, {}, sbTrailingProse, fix45733.rounds);
  check('S2-5(E-APPLY fallback & neg): Missing-o LIB[1424] path retracts FORCED D1 vs C3; trailing-prose retraction still flagged with __rtH',
    appMissC.items.filter(x => x.kind === 'NOT APPLIED').length === 0 && !appMissC.text.includes('FORCED: D1 vs C3') &&
    appProseC.items.length === 1 && appProseC.items[0].kind === 'NOT APPLIED' &&
    /a retraction is written "RETRACTED: <pair>"/.test(appProseC.items[0].why),
    JSON.stringify({ missItems: appMissC.items, proseItems: appProseC.items }));
}

// ============================================================================
// SUITE 3: REV48-BUG45606-2B (pkgRCD LIB[1477] untagged Premise p at c=0)
// ============================================================================
console.log('=== Suite 3: REV48-BUG45606-2B (pkgRCD LIB[1477] c=0 Stale UNEXHIBITED Card) ===');
{
  function loadSbApply(wf) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const grSrc = rebuild(parts.lines, parts.map['Gate Record']);
    const cutIdx = grSrc.indexOf('const GB=');
    const ctx = { $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }) };
    vm.runInNewContext(grSrc.slice(0, cutIdx) + '\nthis.sbApply2024=sbApply2024;', ctx);
    return ctx.sbApply2024;
  }

  const sbBase = loadSbApply(baseWf);
  const sbCand = loadSbApply(candWf);

  // Real grok 1346 lines: CONCEDED LINKS: 3 -> 0 while D3 vs C4 stays DEFENDER LINK BROKEN and RULING -- Premise 3 -- UNEXHIBITED has no (D2) tag
  const oldConceded = 'CONCEDED LINKS: 3 -- Premise 2: UNEXHIBITED (pressed witness Luke 1:35 left unanswered). Premise 3: UNEXHIBITED (pressed witness Matthew 1:16 left unanswered). Premise 4: UNEXHIBITED (pressed witness Luke 3:23 left unanswered).';
  const newConceded0 = 'CONCEDED LINKS: 0 -- Premises 1, 2, 3, 4, 5 and 6 spared.';
  const grokPre = [
    oldConceded,
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1 through 6 spared.',
    'D3 vs C4 (Luke 3:23): DEFENDER LINK BROKEN -- reading as was supposed as fact cannot take the parenthesis.',
    'RULING -- Premise 3 -- UNEXHIBITED',
    'CLAIM: the last link writes was born of Jesus and husband of Joseph',
    'NAMED BY: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." ([DR2] press; [L1] Matthew 1:16)',
    'RULE: Commitment 5 -- "A proven press carried under a listed premise and left unanswered makes that premise unexhibited."',
    'APPLIED: the rule requires an answer that meets the meaning; the record shows an answer whose fit is a begetting the verse does not write; so UNEXHIBITED.',
    'RULING -- Premise 4 -- UNEXHIBITED',
    'APPLIED: so UNEXHIBITED.',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: UNDERDETERMINED',
  ].join('\n');

  const its0 = [
    { sid: 'S6', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the defender 2', line: oldConceded, to: newConceded0 },
    { sid: 'S10', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the defender 3', line: oldConceded, to: newConceded0 },
    { sid: 'S11', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the defender 4', line: oldConceded, to: newConceded0 },
  ];
  const resB0 = sbBase('grok', grokPre, {}, its0, fix45733.rounds);
  const resC0 = sbCand('grok', grokPre, {}, its0, fix45733.rounds);

  check('S3-1(grok 1346 c=0): Base leaves RULING -- Premise 3 -- UNEXHIBITED stale; Cand updates BOTH Premise 3 RULING and its APPLIED: line to SPARED',
    /RULING -- Premise 3 -- UNEXHIBITED/.test(resB0.text) &&
    !/RULING -- Premise 3 -- UNEXHIBITED/.test(resC0.text) &&
    /RULING -- Premise 3 -- SPARED \(derived by the engine/.test(resC0.text) &&
    /updated to SPARED[\s\S]{0,160}so SPARED\./.test(resC0.text) &&
    /RULING -- Premise 4 -- SPARED \(derived by the engine/.test(resC0.text),
    'Base P3 line: ' + resB0.text.split('\n').find(l => l.includes('RULING -- Premise 3')) + ' | Cand P3 line: ' + resC0.text.split('\n').find(l => l.includes('RULING -- Premise 3')) + ' | items=' + JSON.stringify(resC0.items));

  // Negative control: when c > 0 (CONCEDED LINKS: 1 -- Premise 2 counted; Premise 3 & 4 spared) while D3 is broken, broken-link guard STILL holds!
  const newConceded1 = 'CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED; Premises 1, 3, 4, 5 and 6 spared.';
  const its1 = [
    { sid: 'S10', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the defender 3', line: oldConceded, to: newConceded1 },
    { sid: 'S11', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the defender 4', line: oldConceded, to: newConceded1 },
  ];
  const resC1 = sbCand('grok', grokPre, {}, its1, fix45733.rounds);
  check('S3-2(neg c=1): When CONCEDED LINKS > 0 (c=1) and D3 is broken, broken-link guard still preserves Premise 3 protection while Premise 4 flips to SPARED',
    /RULING -- Premise 3 -- UNEXHIBITED/.test(resC1.text) &&
    /RULING -- Premise 4 -- SPARED \(derived by the engine/.test(resC1.text),
    'Cand c=1 P3: ' + resC1.text.split('\n').find(l => l.includes('Premise 3')));

  // Negative control (Rev 46 S2-3 parity): explicitly tagged Premise 2 (C5) at c=0 when C5 is broken MUST stay protected!
  const cOld = 'CHALLENGER CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED; Premise 4: UNEXHIBITED.';
  const cNew0 = 'CHALLENGER CONCEDED LINKS: 0 -- none counted; spared Premises 2, 4.';
  const cPre = [
    'CONCEDED LINKS: 0 -- none counted.',
    cOld,
    'D2 vs C5 (Luke 1:34): CHALLENGER LINK BROKEN -- test break.',
    'D4 vs C4 (Luke 3:23): UNDERDETERMINED -- stands.',
    'RULING -- Premise 2 (C5) -- UNEXHIBITED',
    'RULING -- Challenger premise 4 -- UNEXHIBITED',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: BROKEN',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const cIts = [
    { sid: 'S8', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the challenger 2', line: cOld, to: cNew0 },
    { sid: 'S9', ans: 'CHANGE', rule: 'E-PREM', item: 'PREMISE against the challenger 4', line: cOld, to: cNew0 },
  ];
  const resTagC0 = sbCand('grok', cPre, {}, cIts, fix45733.rounds);
  check('S3-3(Rev 46 S2-3 neg): Explicitly tagged Premise 2 (C5) at c=0 stays protected when C5 is broken, while untagged Challenger premise 4 flips to SPARED',
    /RULING -- Premise 2 \(C5\) -- UNEXHIBITED/.test(resTagC0.text) &&
    /RULING -- Challenger premise 4 -- SPARED \(derived by the engine/.test(resTagC0.text),
    resTagC0.text.split('\n').filter(l => l.includes('RULING')).join(' | '));
}

// ============================================================================
// SUITE 4: REV48-KFCR3-LIVE (TRIAL -> LIVE Promotion, Cure Prompt, Retraction Apply)
// ============================================================================
console.log('=== Suite 4: REV48-KFCR3-LIVE (ENF_STATUS, mlsLines2024, mlsCure, Panel Cure Build, cureRecompute) ===');
{
  function loadPayloads(wf) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const ppSrc = rebuild(parts.lines, parts.map['Panel Payloads']);
    const i1 = ppSrc.indexOf("const TOK=$('Init Seats')");
    const i2 = ppSrc.indexOf('function kkjvText');
    const i3 = ppSrc.indexOf('function drvCheck(');
    const code = ppSrc.slice(0, i1) + '\n' + ppSrc.slice(i2, i3);
    const ctx = { $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }) };
    vm.runInNewContext(code + '\nthis.mlsLines2024=mlsLines2024;', ctx);
    return ctx;
  }

  function loadCureCheck(wf) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const pccSrc = rebuild(parts.lines, parts.map['Panel Cure Check']);
    const cutIdx = pccSrc.indexOf("const PP=$('Panel Payloads')");
    const ctx = { $: () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }) };
    vm.runInNewContext(pccSrc.slice(0, cutIdx) + '\nthis.ENF_STATUS=ENF_STATUS;this.enfLive=enfLive;this.enfSilent=enfSilent;this.mlsCure=mlsCure;this.cureVerdicts=cureVerdicts;this.cureRecompute=cureRecompute;', ctx);
    return ctx;
  }

  const ppBase = loadPayloads(baseWf);
  const ppCand = loadPayloads(candWf);
  const ccBase = loadCureCheck(baseWf);
  const ccCand = loadCureCheck(candWf);

  // 4a. ENF_STATUS & enfLive
  check('S4-1: ENF_STATUS[K-FCR3] flips TRIAL -> LIVE and enfLive flips false -> true (enfSilent remains false like K-SU)',
    ccBase.ENF_STATUS['K-FCR3'] === 'TRIAL' && ccBase.enfLive({ rule: 'K-FCR3' }) === false &&
    ccCand.ENF_STATUS['K-FCR3'] === 'LIVE' && ccCand.enfLive({ rule: 'K-FCR3' }) === true &&
    ccCand.enfSilent({ rule: 'K-FCR3', silent: true }) === false);

  // 4b. Replay ALL 3 Run 45733 seats (reconstructing pre-sendback FORCED lines from SUPERSEDED AUDIT entries) + Run 45685 seats
  const withPreSendbackForced = seatObj => {
    const sup = [];
    for (const l of String(seatObj.audits || '').split('\n')) {
      const m = l.match(/SUPERSEDED LINE -- SEAT: [^;]+; LABEL: [^;]+; ORIGINAL: (FORCED:[\s\S]+?)\]$/);
      if (m) sup.push(m[1].replace(/\(((?:CR|DR)[1-4]|L[1-4])\)/g, '[$1]'));
    }
    return seatObj.reasoning + (sup.length ? '\n' + sup.join('\n') : '');
  };
  const m45733_q_B = ppBase.mlsLines2024(withPreSendbackForced(jud45733.seats.qwen4max), fix45733.rounds, fix45733.kjv_rows);
  const m45733_q_C = ppCand.mlsLines2024(withPreSendbackForced(jud45733.seats.qwen4max), fix45733.rounds, fix45733.kjv_rows);
  const m45733_s_C = ppCand.mlsLines2024(withPreSendbackForced(jud45733.seats.sol), fix45733.rounds, fix45733.kjv_rows);
  const m45733_g_B = ppBase.mlsLines2024(withPreSendbackForced(jud45733.seats.grok), fix45733.rounds, fix45733.kjv_rows);
  const m45733_g_C = ppCand.mlsLines2024(withPreSendbackForced(jud45733.seats.grok), fix45733.rounds, fix45733.kjv_rows);

  const qFcrB = m45733_q_B.items.filter(x => x.rule === 'K-FCR3');
  const qFcrC = m45733_q_C.items.filter(x => x.rule === 'K-FCR3');
  const sFcrC = m45733_s_C.items.filter(x => x.rule === 'K-FCR3');
  const gFcrB = m45733_g_B.items.filter(x => x.rule === 'K-FCR3');
  const gFcrC = m45733_g_C.items.filter(x => x.rule === 'K-FCR3');

  check('S4-2(Run 45733 4/4): Exact 4/4 K-FCR3 hits (qwen4max:1, grok:3, sol:0) with Base TRIAL mark vs Cand LIVE mark & LIVE prompt',
    qFcrB.length === 1 && qFcrC.length === 1 && qFcrC[0].pair === 'D4 vs C2' &&
    sFcrC.length === 0 &&
    gFcrB.length === 3 && gFcrC.length === 3 &&
    m45733_g_B.marks.filter(m => m.includes('K-FCR3; TRIAL, list only')).length === 3 &&
    m45733_g_C.marks.filter(m => m.includes('K-FCR3; LIVE')).length === 3 &&
    m45733_q_C.marks.some(m => m.includes('K-FCR3; LIVE')) &&
    gFcrC.every(x => x.line.includes('LIVE rule (K-FCR3).') && !x.line.includes('TRIAL')),
    JSON.stringify({ q: qFcrC.map(x => x.pair), g: gFcrC.map(x => x.pair), s: sFcrC.length }));

  // Also check Run 45685 seats (qwen4max + argon post-sendback judgments hold 4 remaining FORCED R3 lines)
  let r45685Hits = 0;
  for (const [, seatObj] of Object.entries(fix45685.kfcr3_seats)) {
    const res = ppCand.mlsLines2024(seatObj.reasoning, fix45685.rounds, fix45733.kjv_rows);
    r45685Hits += res.items.filter(x => x.rule === 'K-FCR3').length;
  }
  check('S4-3(Run 45685): K-FCR3 fires cleanly with LIVE status on Run 45685 qwen4max/argon post-sendback judgments (>=4 hits)',
    r45685Hits >= 4,
    `hits=${r45685Hits} live_pre_sb=${fix45685.kfcr3_rows.length}`);

  // 4c. mlsCure LIVE wording on RESTATED, NOT HELD, RETRACTED, and UNCURED
  const sampleItem = gFcrC.find(x => x.pair === 'D3 vs C4');
  const restReply = 'RESTATED: FORCED: D3 vs C4 -- ANSWER [CR4]: "Luke 3:23" -- regraded from [CR4].';
  const respRestReply = 'RESPONSE: K-FCR3 FORCED R3 D3 vs C4 | RESTATED: FORCED: D3 vs C4 -- graded from [CR4].';
  const notHeldReply = 'RESPONSE: K-FCR3 FORCED R3 D3 vs C4 | NOT HELD -- [CR3] was the active link round answer.';
  const retReply = 'RETRACTED: D3 vs C4 -- withdrawn after reading [CR4].';
  const emptyReply = 'No changes made.';

  const cbRest = ccBase.mlsCure(sampleItem, restReply);
  const ccRest = ccCand.mlsCure(sampleItem, restReply);
  const ccRespRest = ccCand.mlsCure(sampleItem, respRestReply);
  const ccNotHeld = ccCand.mlsCure(sampleItem, notHeldReply);
  const ccRet = ccCand.mlsCure(sampleItem, retReply);
  const cbUnc = ccBase.mlsCure(sampleItem, emptyReply);
  const ccUnc = ccCand.mlsCure(sampleItem, emptyReply);

  check('S4-4(mlsCure): Base emits TRIAL/recorded-only; Cand cures RESTATED, RESPONSE|RESTATED, NOT HELD, RETRACTED with LIVE wording (0 recorded-only) and uncures as LIVE rule (K-FCR3)',
    cbRest.st === 'CURED' && /recorded only/.test(cbRest.why) &&
    ccRest.st === 'CURED' && /^LIVE rule \(K-FCR3\):/.test(ccRest.why) && !/recorded only/.test(ccRest.why) &&
    ccRespRest.st === 'CURED' && !/recorded only/.test(ccRespRest.why) &&
    ccNotHeld.st === 'CURED' && /^LIVE rule \(K-FCR3\):/.test(ccNotHeld.why) && !/recorded only/.test(ccNotHeld.why) &&
    ccRet.st === 'CURED' && /^retracted:/.test(ccRet.why) && !/recorded only/.test(ccRet.why) &&
    cbUnc.st === 'UNCURED' && /^TRIAL rule/.test(cbUnc.why) &&
    ccUnc.st === 'UNCURED' && /^LIVE rule \(K-FCR3\):/.test(ccUnc.why),
    JSON.stringify({ cbRest, ccRest, ccRespRest, ccNotHeld, ccRet, ccUnc }));

  // 4d. Panel Cure Build 1 with cure_trial_resend=false: Base skips K-FCR3-only seat; Cand sends cure prompt!
  const runCureBuildSkipCheck = (wf, items) => {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const pcbSrc = rebuild(parts.lines, parts.map['Panel Cure Build 1']);
    const cutIdx = pcbSrc.indexOf("const PP=$('Panel Payloads')");
    const helperCode = pcbSrc.slice(0, cutIdx);
    const testSnippet = `
      const __ctTrial = false;
      const items = __ITEMS.map(x => ({ ...x }));
      const __hasEnf = items.some(x => enfLive(x) || enfSilent(x));
      if (!__ctTrial) items.forEach(x => { if (x && typeof x === 'object' && !(enfLive(x) || enfSilent(x))) x.trial_skipped = true; });
      const __askItems = __ctTrial ? items : items.filter(x => enfLive(x) || enfSilent(x));
      this.result = { __hasEnf, skipped: !__ctTrial && !__hasEnf, askLen: __askItems.length, trialSkipped: items.map(x => !!x.trial_skipped) };
    `;
    const ctx = { __ITEMS: items, $: () => ({ isExecuted: false, first: () => ({ json: {} }) }) };
    vm.runInNewContext(helperCode + '\n' + testSnippet, ctx);
    return ctx.result;
  };
  const cbSkipB = runCureBuildSkipCheck(baseWf, [sampleItem]);
  const cbSkipC = runCureBuildSkipCheck(candWf, [sampleItem]);
  check('S4-5(cure_trial_resend=false): Base skips K-FCR3-only seat (trial_skipped=true); Cand sends cure prompt (askLen=1, trialSkipped=false)',
    cbSkipB.skipped === true && cbSkipB.askLen === 0 && cbSkipB.trialSkipped[0] === true &&
    cbSkipC.skipped === false && cbSkipC.askLen === 1 && cbSkipC.trialSkipped[0] === false,
    JSON.stringify({ cbSkipB, cbSkipC }));

  // 4e. cureRecompute LIB[1311] applies RETRACTED on LIVE K-FCR3 (no longer suppressed by __mlsT)!
  const judgeTxt = [
    'CONCEDED LINKS: 0 -- none counted.',
    'CHALLENGER CONCEDED LINKS: 0 -- none counted.',
    'D3 vs C4 (Luke 3:23): DEFENDER LINK BROKEN -- test break.',
    'FORCED: D3 vs C4 -- MEANS [DR2]: "test" -- ANSWER [CR3]: "test" -- FAILS: "test"',
    'DEFENSE STANDING: BROKEN',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: CHALLENGER WINS',
  ].join('\n');
  const retractReply = {
    ok: true,
    text: 'RETRACTED: D3 vs C4 -- [CR4] answers Luke 3:23 directly with full layers, so the [CR3]-quoted forced break is withdrawn.\nCORRECTED RESULT: HELD-1',
  };
  const vB = [{ rule: 'K-FCR3', pair: 'D3 vs C4', link: 'FORCED R3 D3 vs C4', status: 'CURED' }];
  const rcB = ccBase.cureRecompute('grok', judgeTxt, {}, [sampleItem], vB, retractReply);
  const rcC = ccCand.cureRecompute('grok', judgeTxt, {}, [sampleItem], vB, retractReply);
  check('S4-6(LIB[1311] cureRecompute): Base suppresses K-FCR3 retraction (__mlsT -> null); Cand applies K-FCR3 retraction cleanly',
    rcB === null && rcC !== null && /RETRACTED D3 vs C4/.test(JSON.stringify(rcC)),
    JSON.stringify({ rcB, rcC }));
}

// ============================================================================
// SUITE 5: REV48-NEW45733-4-AND-WHOLE (Stacked Headers, ORACLE LAYERS, Whole Sight & Held Conclusions)
// ============================================================================
console.log('=== Suite 5: REV48-NEW45733-4-AND-WHOLE (Stacked Headers + ORACLE LAYERS + Prompt + 6->5->4 Revert) ===');
{
  const loadPly = wf => {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const code = rebuild(parts.lines, parts.map['PRESS LAYERS']);
    const c = {};
    vm.runInNewContext(code + '\nthis.PLY=PLY;this.REFP=REFP;', c);
    return c.PLY;
  };

  const execNode = async (wf, nodeName, dProf, cProf, Rmap) => {
    const slCode = getNodeCode(wf, 'Shared Library');
    const js = getNodeCode(wf, nodeName);
    const S = {
      run_token: 'REV48-TEST', topic: 'test topic', dpos: 'defender position', cpos: 'challenger position',
      ply_resend: false, layb_resend: false,
      defender: { engine: 'anthropic', model: 'm', profile: dProf },
      challenger: { engine: 'anthropic', model: 'm', profile: cProf },
    };
    const ext = raw => ({ isExecuted: !!raw, first: () => ({ json: { raw: raw || '', run_token: S.run_token, msg_id: 'm1' } }) });
    const mp = {
      'Shared Library': { params: { jsCode: slCode } },
      'Init Seats': { isExecuted: true, first: () => ({ json: S }) },
      'Format Guards': { isExecuted: true, first: () => ({ json: { gt: 'GUARDS_BODY', gl: ['DG-8'], tt: '' } }) },
      'Record RPC': { isExecuted: true, all: () => [] },
      'D1B Extract': ext(Rmap.CR1), 'C1B Extract': ext(Rmap.DR1),
      'D2B Extract': ext(Rmap.CR2), 'C2B Extract': ext(Rmap.DR2),
      'D3B Extract': ext(Rmap.CR3), 'C3B Extract': ext(Rmap.DR3),
      'D3 Extract': ext(Rmap.CR3), 'D4 Extract': ext(Rmap.CR4),
      'D3 Build': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, call: { fam: 'anthropic', model: 'm', body: { messages: [] } } } }) },
      'D4 Build': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, call: { fam: 'anthropic', model: 'm', body: { messages: [] } } } }) },
    };
    const $ = n => mp[n] || { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    return (await vm.runInNewContext(`(async function(){\n${js}\n})()`, {
      $, $input: { first: () => ({ json: {} }), all: () => [] }, console, setTimeout,
      $execution: { customData: { set: () => {} } },
    }))[0].json;
  };

  // Run Build Save Body's exact L286 ORACLE LAYERS snippet directly from node jsCode
  const evalOracleLayers = (wf, cr4) => {
    const code = getNodeCode(wf, 'Build Save Body');
    const line = code.split('\n').find(l => l.includes('AUDIT: ORACLE LAYERS'));
    const ctx = { S: { defender: { profile: 'oracle' } }, d: { cr4 }, FF: [] };
    vm.runInNewContext(line, ctx);
    return ctx.FF[0] || '';
  };

  const plyBase = loadPly(baseWf);
  const plyCand = loadPly(candWf);

  // 5a. Stacked blocks on Run 45733 CR4 + adversarial divider/blank-line/EOF control
  const b45733B = plyBase.blocks(fix45733.rounds.CR4);
  const b45733C = plyCand.blocks(fix45733.rounds.CR4);
  check('S5-1(CR4 blocks): Both find 54 ANSWER headers; Base leaves 24 empty 1-line blocks; Cand propagates shared bodies to all 54 blocks',
    b45733B.length === 54 && b45733C.length === 54 &&
    b45733B.filter(b => b.lines.length === 1).length === 24 &&
    b45733C.filter(b => b.lines.length === 1).length === 0,
    `base1Line=${b45733B.filter(b => b.lines.length === 1).length} cand1Line=${b45733C.filter(b => b.lines.length === 1).length}`);

  const advStack = [
    '### ANSWER: Matthew 1:18 -- D1 --',
    '',
    '### ANSWER: Matthew 1:25 -- D6 --',
    '[L1] Matthew 1:18 "before they came together" Matthew 1:24 "took unto him his wife" Matthew 1:25 "knew her not"',
    '[L2] synerchomai (G4905)',
    '[L3] Acts 11:12 "accompanied me" Acts 21:22 "come together"',
    '[L4] shared body',
    '---',
    '### ANSWER: John 3:6 -- D4 --',
    '[L1] John 3:6 "That which is born of the flesh is flesh"',
    '[L4] no romans here',
    '### ANSWER: Luke 1:34 -- D1 --',
  ].join('\n');
  const advBlocks = plyCand.blocks(advStack);
  check('S5-2(adv stacks): Blank-separated stack shares body; --- divider prevents cross-bleed; trailing EOF header stays clean 1-line block',
    advBlocks.length === 4 &&
    advBlocks[0].ref === 'Matthew 1:18' && advBlocks[0].lines.some(l => l.includes('Matthew 1:24')) &&
    advBlocks[1].ref === 'Matthew 1:25' && advBlocks[1].lines.some(l => l.includes('Matthew 1:24')) &&
    advBlocks[2].ref === 'John 3:6' && !advBlocks[2].lines.some(l => l.includes('Matthew 1:24')) &&
    advBlocks[3].ref === 'Luke 1:34' && advBlocks[3].lines.length === 1,
    JSON.stringify(advBlocks.map(b => ({ ref: b.ref, n: b.lines.length }))));

  // 5b. Build Save Body L286 ORACLE LAYERS on Run 45733 CR4
  const olBase = evalOracleLayers(baseWf, fix45733.rounds.CR4);
  const olCand = evalOracleLayers(candWf, fix45733.rounds.CR4);
  check('S5-3(ORACLE LAYERS): Base reports 54/30/30 on Run 45733 CR4; Cand reports accurate 54/54/54 across stacked blocks',
    olBase.includes('CLOSE ANSWERS: 54; WITH [L2]: 30; WITH [L4]: 30') &&
    olCand.includes('CLOSE ANSWERS: 54; WITH [L2]: 54; WITH [L4]: 54'),
    `base=${olBase} | cand=${olCand}`);

  asyncTests.push(async () => {
    // 5c. Real D4B Build & D3B Build on Run 45733 + Run 45685 regression guard
    const d4_45733_B = await execNode(baseWf, 'D4B Build', 'oracle', 'plain', fix45733.rounds);
    const d4_45733_C = await execNode(candWf, 'D4B Build', 'oracle', 'plain', fix45733.rounds);
    const d3_45733_C = await execNode(candWf, 'D3B Build', 'oracle', 'plain', fix45733.rounds);
    const d3_45685_C = await execNode(candWf, 'D3B Build', 'oracle', 'plain', fix45685.rounds);
    const d4_45685_C = await execNode(candWf, 'D4B Build', 'oracle', 'plain', fix45685.rounds);

    check('S5-4(Run 45733 D4B): Base flags 3 items (false Matt 1:18 2c, false John 3:6 3c, true Matt 1:20 3c); Cand flags ONLY 1 true item (Matt 1:20 3c missing Rom 1:3), 0 4b false hits',
      d4_45733_B.req_list_count === 3 &&
      d4_45733_C.req_list_count === 1 &&
      d4_45733_C.req_list[0].rule === '3c' &&
      d4_45733_C.req_list[0].ref === 'Matthew 1:20' &&
      d4_45733_C.req_list[0].missing.includes('Romans 1:3') &&
      d4_45733_C.synerchomai_4b_count === 0 &&
      d3_45733_C.synerchomai_4b_count === 0,
      JSON.stringify({ baseReq: d4_45733_B.req_list.map(x => `${x.rule}:${x.ref}`), candReq: d4_45733_C.req_list.map(x => `${x.rule}:${x.ref}`), s4b: d4_45733_C.synerchomai_4b }));

    check('S5-5(Run 45685 regression guard): Rev 47 4b/4c behavior 100% preserved on Run 45685 D3B & D4B',
      d3_45685_C.req_list_count === 1 && d3_45685_C.req_list[0].ref === 'John 3:6' &&
      d3_45685_C.synerchomai_4b_count === 2 &&
      d4_45685_C.req_list.some(x => x.rule === '3c' && x.ref === 'Matthew 1:18') &&
      d4_45685_C.synerchomai_4b_count === 2);

    // 5d. Init with Guards Oracle-only Whole-Sight-and-Held-Conclusion expansion + Rulings 382/383 isolation
    const iwgOrcB = await execNode(baseWf, 'Init with Guards', 'oracle', 'plain', fix45733.rounds);
    const iwgOrcC = await execNode(candWf, 'Init with Guards', 'oracle', 'plain', fix45733.rounds);
    const iwgPlnB = await execNode(baseWf, 'Init with Guards', 'plain', 'plain', fix45733.rounds);
    const iwgPlnC = await execNode(candWf, 'Init with Guards', 'plain', 'plain', fix45733.rounds);

    const newHead = 'READ AND CONSUME EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE.';
    check('S5-6(Init with Guards Oracle): Cand Oracle dsys carries exact Whole-Sight-and-Held-Conclusion directive with zero Sight NNN leak; csys untouched',
      !iwgOrcB.dsys.includes(newHead) &&
      iwgOrcC.dsys.includes(newHead) &&
      iwgOrcC.dsys.includes('Read every served sight and held conclusion completely from start to finish before composing Round 1 and Round 3') &&
      iwgOrcC.dsys.includes('never to skipping served sights, held conclusions, or clipping lexicon glosses') &&
      !/\bSight\s+\d+\b|\bS-\d+\b/i.test(iwgOrcC.dsys.slice(iwgOrcC.dsys.indexOf(newHead), iwgOrcC.dsys.indexOf(newHead) + 700)) &&
      !iwgOrcC.csys.includes(newHead) && iwgOrcC.csys === iwgOrcB.csys);

    check('S5-7(Rulings 382/383): Plain Defender and Plain Challenger prompts remain 100% byte-identical between Base and Cand',
      iwgPlnC.dsys === iwgPlnB.dsys && iwgPlnC.csys === iwgPlnB.csys &&
      !iwgPlnC.dsys.includes(newHead) && !iwgPlnC.csys.includes(newHead));

    // 5e. Stacked 6->5->4 revert reverts Package 6 then Package 5, leaving Packages 1-4 active!
    const rev6Doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_new45733_1.json'), 'utf8'));
    const rev5Doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_new45733_4_and_whole.json'), 'utf8'));
    const wfStage5 = applyRevertDoc(candWf, rev6Doc);
    const wfStage4 = applyRevertDoc(wfStage5, rev5Doc);
    const s5Step = manifest.ops_and_reverts.stacked_per_bug_reverts.find(s => s.revert_file === 'revert_new45733_1.json');
    const s4Step = manifest.ops_and_reverts.stacked_per_bug_reverts.find(s => s.revert_file === 'revert_new45733_4_and_whole.json');
    const iwgS4 = await execNode(wfStage4, 'Init with Guards', 'oracle', 'plain', fix45733.rounds);
    const d4S4 = await execNode(wfStage4, 'D4B Build', 'oracle', 'plain', fix45733.rounds);
    const s4Parts = splitLib(getNodeCode(wfStage4, 'Shared Library'));
    check('S5-8(6->5->4 revert): revert_new45733_1 & revert_new45733_4_and_whole match Stage 5 & Stage 4 canon_md5, keeping Packages 1-4 intact',
      !!s5Step && pyCanonMd5(wfStage5, false) === s5Step.canon_md5 &&
      !!s4Step && pyCanonMd5(wfStage4, false) === s4Step.canon_md5 &&
      !iwgS4.dsys.includes(newHead) &&
      d4S4.req_list_count === 3 &&
      s4Parts.lines[514].includes("'K-FCR3':'LIVE'") &&
      s4Parts.lines[1477].includes('(__lm||g1.pg.n!==0)') &&
      !s4Parts.lines[2918].includes('ri6Col2024'));
  });
}

// ============================================================================
// SUITE 6: REV48-NEW45733-1 (Complete 3-Part Closing-Contradiction Fix)
// ============================================================================
console.log('=== Suite 6: REV48-NEW45733-1 (VERSE->REVERSED + Check C P8 + Second-Family pkgTWC) ===');
{
  const cerBaseCode = getNodeCode(baseWf, 'Close Enforcer Record');
  const cerCandCode = getNodeCode(candWf, 'Close Enforcer Record');
  const jcrBaseCode = getNodeCode(baseWf, 'Judge Contradiction Record');
  const jcrCandCode = getNodeCode(candWf, 'Judge Contradiction Record');

  const runRec = (jsCode, { isJCR, buildItems, inputTexts, F, cands = [], cands_only = false }) => {
    const defLinks = { DEFENDER: [1, 2, 3, 4, 5, 6], CHALLENGER: [1, 2, 3, 4, 5, 6] };
    const ba = buildItems.map(b => ({ run_token: 'RT', model: 'openai/gpt-6.2-sol', links: defLinks, cands, cands_only, body: { model: 'openai/gpt-6.2-sol', messages: [{}, { content: 'P' }] }, ...b }));
    const bm = { first: () => ({ json: ba[0] }), all: () => ba.map(json => ({ json })) };
    const $ = name => name === (isJCR ? 'Judge Contradiction Build' : 'Close Enforcer Build') ? bm
      : name === 'Regrade Load' ? { isExecuted: false, first: () => ({ json: null }) }
      : name === 'Final Output' ? { first: () => ({ json: F }) }
      : { first: () => ({ json: { pp_ok: true } }) };
    const $input = { all: () => inputTexts.map(txt => ({ json: { choices: [{ message: { content: txt } }] } })) };
    const out = vm.runInNewContext(`(function(){ ${jsCode} })()`, { $, $input, console })[0].json;
    return isJCR ? { cec: out.jcc, log: out.jcc_log } : { cec: out.cec, log: out.cec_log };
  };

  const F45733 = {
    cr1: fix45733.rounds.CR1, cr2: fix45733.rounds.CR2, cr3: fix45733.rounds.CR3, cr4: fix45733.rounds.CR4,
    gr1: fix45733.rounds.DR1, gr2: fix45733.rounds.DR2, dr3: fix45733.rounds.DR3, dr4: fix45733.rounds.DR4,
  };
  const r69578 = fix45733.enforcer_rows.find(r => r.id === 69578) || { response_line: 'CLOSE-CONTRADICTION: X15 -- DEFENDER -- LINK 3 -- CONFIRMED -- EARLIER [CR3] "Two verses on, the child "was subject unto them" (2:51), the "thy father and I" of 2:48." -- CLOSING [CR4] "Luke 2:48-51 keeps both: Mary\'s "thy father," patēr in its literal sense; the child\'s "my Father\'s"; and his hypotassō to those two." -- test' };
  const x15Line = 'CLOSE-CONTRADICTION: X15 -- DEFENDER -- LINK 3 -- CONFIRMED -- EARLIER [CR3] "Two verses on, the child \\"was subject unto them\\" (2:51), the \\"thy father and I\\" of 2:48." -- CLOSING [CR4] "Luke 2:48-51 keeps both: Mary\'s \\"thy father,\\" pat\\u0113r in its literal sense; the child\'s \\"my Father\'s\\"; and his hypotass\\u014d to those two." -- test'.replace(/\\"/g, '"').replace(/\\u0113/g, '\u0113').replace(/\\u014d/g, '\u014d');
  const x47Line = x15Line.replace('X15', 'X47');
  const vCands = [
    { id: 'X15', side: 'DEFENDER', kind: 'VERSE', n: 'Luke 2:48', vkey: 'luk 2:48', by: 'the code (ASK 590)' },
    { id: 'X47', side: 'DEFENDER', kind: 'VERSE', n: 'Luke 2:51', vkey: 'luk 2:51', by: 'the code (ASK 590)' },
  ];
  const b45733 = [
    { copy: 1, side: 'DEFENDER', model: 'openai/gpt-6.2-sol', cands: vCands },
    { copy: 2, side: 'DEFENDER', model: 'x-ai/grok-4.7', temperature: 0, body: undefined, cands: vCands },
  ];
  const r45733B = runRec(cerBaseCode, { isJCR: false, buildItems: b45733, inputTexts: [x15Line + '\n' + x47Line, x15Line + '\n' + x47Line], F: F45733, cands: vCands });
  const r45733C = runRec(cerCandCode, { isJCR: false, buildItems: b45733, inputTexts: [x15Line + '\n' + x47Line, x15Line + '\n' + x47Line], F: F45733, cands: vCands });

  check('S6-1(Run 45733 X15/X47): Base confirms LINK 3 (1 confirmed); Cand rejects all 4 via Check C P8 (CR2) with 0 confirmed, 0 reversed, and logs per-copy judge_model + model2',
    r45733B.cec.confirmed.length === 1 &&
    r45733C.cec.confirmed.length === 0 && r45733C.cec.reversed.length === 0 &&
    r45733C.cec.rows.length === 4 &&
    r45733C.cec.rows.every(r => r.status === 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)' && /CR2/.test(r.note || '')) &&
    r45733C.cec.model === 'openai/gpt-6.2-sol' && r45733C.cec.model2 === 'x-ai/grok-4.7' &&
    r45733C.log.filter(x => x.judge_model === 'openai/gpt-6.2-sol').length === 2 &&
    r45733C.log.filter(x => x.judge_model === 'x-ai/grok-4.7').length === 2,
    JSON.stringify({ bConf: r45733B.cec.confirmed.length, cConf: r45733C.cec.confirmed.length, cRev: r45733C.cec.reversed.length, statuses: r45733C.cec.rows.map(r => r.status), models: r45733C.log.map(x => x.judge_model) }));

  // S6-2: Part 1 VERSE-kind CONFIRMED -> REVERSED disregard path (2/2, 1/2 conflict, and LINK-kind stays CONFIRMED)
  const FPart1 = {
    cr1: 'DECLARED CHAIN\nD3: Joseph is the natural father.',
    cr2: 'Luke 2:48 names Joseph as Mary calls him thy father in the temple.',
    cr3: 'ANSWER: Luke 2:48 -- D3 --\nLuke 2:48 explicitly names Joseph the father of Jesus.',
    cr4: 'ANSWER: Luke 2:48 -- D3 --\nLuke 2:48 denies that Joseph is the father of Jesus at all.',
  };
  const vCand1 = [{ id: 'X9', side: 'DEFENDER', kind: 'VERSE', n: 'Luke 2:48', vkey: 'luk 2:48', by: 'the code (ASK 590)' }];
  const lCand1 = [{ id: 'X10', side: 'DEFENDER', kind: 'LINK', n: 3, by: 'the code (pkgWVR)' }];
  const vConfLine = 'CLOSE-CONTRADICTION: X9 -- DEFENDER -- LINK 3 -- CONFIRMED -- EARLIER [CR3] "Luke 2:48 explicitly names Joseph the father of Jesus." -- CLOSING [CR4] "Luke 2:48 denies that Joseph is the father of Jesus at all." -- opposite readings';
  const vNotLine = 'CLOSE-CONTRADICTION: X9 -- DEFENDER -- LINK 3 -- NOT A CONTRADICTION -- EARLIER [CR3] "Luke 2:48 explicitly names Joseph the father of Jesus." -- CLOSING [CR4] "Luke 2:48 denies that Joseph is the father of Jesus at all." -- compatible';
  const lConfLine = vConfLine.replace('X9', 'X10');
  const p1B = runRec(cerBaseCode, { isJCR: false, buildItems: [{ copy: 1, side: 'DEFENDER', cands: vCand1 }, { copy: 2, side: 'DEFENDER', model: 'x-ai/grok-4.7', temperature: 0, body: undefined, cands: vCand1 }], inputTexts: [vConfLine, vConfLine], F: FPart1, cands: vCand1 });
  const p1C2 = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side: 'DEFENDER', cands: vCand1 }, { copy: 2, side: 'DEFENDER', model: 'x-ai/grok-4.7', temperature: 0, body: undefined, cands: vCand1 }], inputTexts: [vConfLine, vConfLine], F: FPart1, cands: vCand1 });
  const p1C1 = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side: 'DEFENDER', cands: vCand1 }, { copy: 2, side: 'DEFENDER', model: 'x-ai/grok-4.7', temperature: 0, body: undefined, cands: vCand1 }], inputTexts: [vConfLine, vNotLine], F: FPart1, cands: vCand1 });
  const p1Link = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side: 'DEFENDER', cands: lCand1 }, { copy: 2, side: 'DEFENDER', model: 'x-ai/grok-4.7', temperature: 0, body: undefined, cands: lCand1 }], inputTexts: [lConfLine, lConfLine], F: FPart1, cands: lCand1 });

  check('S6-2(Part 1 VERSE->REVERSED): Base auto-breaks LINK 3 on VERSE CONFIRMED; Cand routes 2/2 VERSE CONFIRMED to reversed[] (0 confirmed), drops 1/2 conflict, and keeps LINK-kind CONFIRMED in confirmed[]',
    p1B.cec.confirmed.length === 1 && p1B.cec.reversed.length === 0 &&
    p1C2.cec.confirmed.length === 0 && p1C2.cec.reversed.length === 1 && p1C2.cec.reversed[0].verse === 'Luke 2:48' &&
    p1C2.cec.rows[0].status === 'REVERSED' && p1C2.cec.rows[1].status === 'REVERSED (second check)' &&
    p1C1.cec.confirmed.length === 0 && p1C1.cec.reversed.length === 0 &&
    p1Link.cec.confirmed.length === 1 && p1Link.cec.reversed.length === 0,
    JSON.stringify({ b: p1B.cec.confirmed.length, c2: { conf: p1C2.cec.confirmed.length, rev: p1C2.cec.reversed.length, st: p1C2.cec.rows.map(r => r.status) }, c1: { conf: p1C1.cec.confirmed.length, rev: p1C1.cec.reversed.length }, lk: p1Link.cec.confirmed.length }));

  // S6-3: Full 135-row (37-run) replay_closecon_135.json zero-regression check (Base CER vs Cand CER)
  const fix135 = readFixJson('replay_closecon_135.json');
  const mapF = r => ({ cr1: r.claude_r1 || '', cr2: r.claude_r2 || '', cr3: r.engine_r3 || '', cr4: r.defender_r4 || '', gr1: r.engine_r1 || '', gr2: r.engine_r2 || '', dr3: r.challenger_r3 || '', dr4: r.challenger_r4 || '' });
  const extraDrops = [];
  const checkCDropsC = [];
  let survB = 0, survC = 0;
  for (const r of fix135.rows) {
    const rawF = fix135.runs[String(r.run_token)] || {};
    const F = mapF(rawF);
    // Use closing_q & earlier_q from response_line so cecStands passes cleanly on runs whose R1/R4 aren't in the 4-field fixture
    const lm = String(r.response_line || '').match(/--\s*(DEFENDER|CHALLENGER)\s*--\s*LINK\s*(\d+)\s*--\s*CONFIRMED\s*--\s*EARLIER\s*\[?\s*([CD]R\d)\s*\]?\s*["\u201c](.*?)["\u201d]\s*--\s*CLOSING\s*\[?\s*([CD]R\d)\s*\]?\s*["\u201c](.*?)["\u201d]/i);
    if (!lm) continue;
    const side = lm[1].toUpperCase(), er = lm[3].toUpperCase(), eq = lm[4], cr = lm[5].toUpperCase(), cq = lm[6];
    const kMap = { CR1: 'cr1', CR2: 'cr2', CR3: 'cr3', CR4: 'cr4', DR1: 'gr1', DR2: 'gr2', DR3: 'dr3', DR4: 'dr4' };
    if (!F[kMap[er]]) F[kMap[er]] = eq;
    if (!F[kMap[cr]]) F[kMap[cr]] = cq;
    const oB = runRec(cerBaseCode, { isJCR: false, buildItems: [{ copy: 1, side }], inputTexts: [r.response_line], F });
    const oC = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side }], inputTexts: [r.response_line], F });
    const sB = oB.cec.rows[0] && oB.cec.rows[0].status;
    const sC = oC.cec.rows[0] && oC.cec.rows[0].status;
    if (sB === 'CONFIRMED') survB++;
    if (sC === 'CONFIRMED') survC++;
    if (sC && sC.startsWith('NOT CONFIRMED (already stated')) checkCDropsC.push(r.id);
    if (sB === 'CONFIRMED' && sC !== 'CONFIRMED') extraDrops.push({ id: r.id, rt: r.run_token, sB, sC, note: oC.cec.rows[0] && oC.cec.rows[0].note });
  }
  check('S6-3(135-row replay): Cand Check C P8 causes ZERO extra false drops vs Rev 47 CER across all 135 rows (37 runs; 76/76 surviving single-copy CONFIRMED identical); Run 45606 68021/68045 still rejected',
    extraDrops.length === 0 && survB === survC && survC === 76 && checkCDropsC.includes(68021) && checkCDropsC.includes(68045),
    JSON.stringify({ survB, survC, extraDrops, checkCDropsC }));

  // S6-4: Adversarial Check C P8 controls across BOTH Close Enforcer Record AND Judge Contradiction Record
  const p8Controls = [
    ['8-word KJV verse quote in R2 + genuine reversal -> CONFIRMED', 'CHALLENGER', { gr1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."', gr2: 'Matthew 1:20 states "that which is conceived in her is of the Holy Ghost" in context.', dr3: 'Earlier link four reading affirms Joseph as father.', dr4: 'C4: that which is conceived in her is of the Holy Ghost excludes Joseph.' }, 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Earlier link four reading affirms Joseph as father." -- CLOSING [DR4] "C4: that which is conceived in her is of the Holy Ghost excludes Joseph." -- KJV quote', 'CONFIRMED'],
    ['8-word shared subject with flipped negation -> CONFIRMED', 'DEFENDER', { cr2: 'The angel spoke directly to Joseph regarding the house of David in Galilee.', cr3: 'Earlier link three claim.', cr4: 'The angel did NOT speak directly to Joseph regarding the house of David in Galilee.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 3 -- CONFIRMED -- EARLIER [CR3] "Earlier link three claim." -- CLOSING [CR4] "The angel did NOT speak directly to Joseph regarding the house of David in Galilee." -- flipped polarity', 'CONFIRMED'],
    ['R2 claim withdrawn in R3 then reclaimed in R4 -> CONFIRMED (__skipR2)', 'DEFENDER', { cr2: 'Joseph took Mary into his house strictly as a covenant sign of kingship.', cr3: 'I withdraw the claim that Joseph took Mary into his house strictly as a covenant sign.', cr4: 'Joseph took Mary into his house strictly as a covenant sign of kingship in Matthew.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR3] "I withdraw the claim that Joseph took Mary into his house strictly as a covenant sign." -- CLOSING [CR4] "Joseph took Mary into his house strictly as a covenant sign of kingship in Matthew." -- reclaimed withdrawal', 'CONFIRMED'],
    ['Non-KJV prose restatement (9+ words, >=30% run, >=50% cov, same pol) -> REJECTED', 'DEFENDER', { cr2: 'The covenant word holds David\'s natural seed and God\'s covenant fatherhood side by side in the same verse.', cr3: 'Two verses on, the child was subject unto them.', cr4: 'Scripture keeps David\'s natural seed and God\'s covenant fatherhood side by side together.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 3 -- CONFIRMED -- EARLIER [CR3] "Two verses on, the child was subject unto them." -- CLOSING [CR4] "Scripture keeps David\'s natural seed and God\'s covenant fatherhood side by side together." -- R2 restatement', 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)'],
    ['Shared [L1]/[L3] preamble before "the chain is that" + opposite conclusion -> CONFIRMED', 'CHALLENGER', { gr2: '[L4] From [L1] Hebrews 2:14 took part of the same with [L3] Hebrews 2:17 made like unto his brethren, the chain is that Joseph begat Jesus.', dr3: 'Earlier link five reading.', dr4: '[L4] From [L1] Hebrews 2:14 took part of the same with [L3] Hebrews 2:17 made like unto his brethren, the chain is that no human father existed.' }, 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "Earlier link five reading." -- CLOSING [DR4] "[L4] From [L1] Hebrews 2:14 took part of the same with [L3] Hebrews 2:17 made like unto his brethren, the chain is that no human father existed." -- opposite chain conclusion', 'CONFIRMED'],
    ['Opponent attribution in own R3 -> CONFIRMED', 'DEFENDER', { cr2: 'Early claim in CR2 for link six.', cr3: '[L4] The challenger wrote: [DR2] "John\'s filling comes after the bearing promised to his father in Luke 1:13, while the Holy Ghost comes upon Mary before the conceiving"', cr4: 'John\'s filling comes after the bearing promised to his father, while the Holy Ghost comes upon Mary before the conceiving, Luke 1:15.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 6 -- CONFIRMED -- EARLIER [CR2] "Early claim in CR2 for link six." -- CLOSING [CR4] "John\'s filling comes after the bearing promised to his father, while the Holy Ghost comes upon Mary before the conceiving, Luke 1:15." -- opp wrote', 'CONFIRMED'],
    ['P5b-5 revBiblicalPhrase 9-word shared prefix + opposite predicate (<60% content words) -> CONFIRMED', 'CHALLENGER', { gr2: 'The seed of David according to the flesh is established by biological paternity.', dr3: 'Earlier link four reading.', dr4: 'C4 -- SUPPORTS: the seed of David according to the flesh is satisfied by legal adoption alone.' }, 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Earlier link four reading." -- CLOSING [DR4] "C4 -- SUPPORTS: the seed of David according to the flesh is satisfied by legal adoption alone." -- opposite predicate', 'CONFIRMED'],
  ];
  let p8CtrlOk = true;
  const p8CtrlFail = [];
  for (const [label, side, F, line, exp] of p8Controls) {
    const oC = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side }], inputTexts: [line], F });
    const oJ = runRec(jcrCandCode, { isJCR: true, buildItems: [{ copy: 1, side }], inputTexts: [line], F });
    if (oC.cec.rows[0].status !== exp || oJ.cec.rows[0].status !== exp) {
      p8CtrlOk = false;
      p8CtrlFail.push({ label, exp, cer: oC.cec.rows[0].status, jcr: oJ.cec.rows[0].status });
    }
  }
  check('S6-4(Adversarial P8 controls): All 7 adversarial controls (incl. P5b-5 revBiblicalPhrase & R3 withdrawal reclaim) pass identically on BOTH CER and JCR',
    p8CtrlOk, JSON.stringify(p8CtrlFail));

  // S6-5: Part 3 Resolve Seats enforcer2 selection across 4 scenarios
  const rsCode = getNodeCode(candWf, 'Resolve Seats');
  const runResolveSeats = (dSeat, cSeat, panelOrder, modelsOverride = {}) => {
    const baseModels = {
      claude_synthesis: { seat: 'claude_synthesis', provider: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-opus-4.6', max_tokens: 16000 },
      deepseek_debate: { seat: 'deepseek_debate', provider: 'deepseek', family: 'deepseek', api_model: 'deepseek-reasoner', max_tokens: 64000 },
      deepseek: { seat: 'deepseek', provider: 'deepseek', family: 'deepseek', api_model: 'deepseek-reasoner', max_tokens: 64000 },
      sol62: { seat: 'sol62', provider: 'openai', family: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 32000 },
      sol: { seat: 'sol', provider: 'openai', family: 'openai', api_model: 'openai/gpt-6.2-sol-alt', max_tokens: 32000 },
      grok: { seat: 'grok', provider: 'xai', family: 'xai', api_model: 'x-ai/grok-4.7', max_tokens: 32000 },
      neon: { seat: 'neon', provider: 'google', family: 'google', api_model: 'google/gemini-4-neon', max_tokens: 64000 },
      qwen4max: { seat: 'qwen4max', provider: 'qwen', family: 'qwen', api_model: 'qwen/qwen4-max', max_tokens: 32000 },
      ...modelsOverride,
    };
    const S = {
      run_token: 'RT-RS',
      defender: { engine: dSeat, mc_seat: dSeat, fam: 'openrouter', profile: 'oracle' },
      challenger: { engine: cSeat, mc_seat: cSeat, fam: 'openrouter', profile: 'plain' },
      panel_order: panelOrder,
      panel_reserve: null,
      single_judge: null,
      alt_order: [],
    };
    const $ = n => n === 'Init Seats' ? { first: () => ({ json: S }) }
      : n === 'Fetch Models' ? { all: () => Object.values(baseModels).filter(Boolean).map(json => ({ json })) }
      : n === 'Fetch Drift Guards' ? { all: () => [] }
      : n === 'Fetch Tensions' ? { all: () => [] }
      : { first: () => ({ json: {} }), all: () => [] };
    return vm.runInNewContext(`(function(){ ${rsCode} })()`, { $, $execution: { customData: { set: () => {} } } })[0].json;
  };
  const rsNorm = runResolveSeats('claude_synthesis', 'deepseek_debate', ['qwen4max', 'sol', 'grok']);
  const rsGrokDeb = runResolveSeats('claude_synthesis', 'grok', ['qwen4max', 'sol', 'neon']);
  const rsSolDeb = runResolveSeats('claude_synthesis', 'sol62', ['qwen4max', 'neon']);
  const rsNoBackup = runResolveSeats('claude_synthesis', 'deepseek_debate', ['qwen4max'], { grok: null, neon: null });

  check('S6-5(Resolve Seats enforcer2): sol62->grok (even with grok on panel), grok debating->neon, sol62 debating->grok/neon, no backup->null',
    rsNorm.enforcer.seat === 'sol62' && rsNorm.enforcer2 && rsNorm.enforcer2.seat === 'grok' && rsNorm.enforcer2.fam === 'grok' &&
    rsGrokDeb.enforcer.seat === 'sol62' && rsGrokDeb.enforcer2 && rsGrokDeb.enforcer2.seat === 'neon' && rsGrokDeb.enforcer2.fam === 'gemini' &&
    rsSolDeb.enforcer.seat === 'grok' && rsSolDeb.enforcer2 && rsSolDeb.enforcer2.seat === 'neon' &&
    rsNoBackup.enforcer.seat === 'sol62' && rsNoBackup.enforcer2 === null,
    JSON.stringify({ norm: [rsNorm.enforcer.seat, rsNorm.enforcer2 && rsNorm.enforcer2.seat], grokDeb: [rsGrokDeb.enforcer.seat, rsGrokDeb.enforcer2 && rsGrokDeb.enforcer2.seat], solDeb: [rsSolDeb.enforcer.seat, rsSolDeb.enforcer2 && rsSolDeb.enforcer2.seat], noBk: rsNoBackup.enforcer2 }));

  // S6-6: End-to-end Close Enforcer Build -> Close Batch Split -> Close Batch Rest Prep -> Close Group Retry Build
  const cebCode = getNodeCode(candWf, 'Close Enforcer Build');
  const cbsCode = getNodeCode(candWf, 'Close Batch Split');
  const cbrpCode = getNodeCode(candWf, 'Close Batch Rest Prep');
  const cgrbCode = getNodeCode(candWf, 'Close Group Retry Build');

  const runCloseBatchPipe = (rsObj) => {
    const S = { run_token: 'RT-PIPE' };
    const acxItems = [{ acx_skip: false, body: { model: rsObj.enforcer.api_model, messages: [{ role: 'user', content: 'acx' }] } }];
    const $ceb = n => n === 'Init Seats' ? { first: () => ({ json: S }) }
      : n === 'Resolve Seats' ? { first: () => ({ json: rsObj }) }
      : n === 'Regrade Load' ? { isExecuted: false }
      : n === 'Final Output' ? { first: () => ({ json: F45733 }) }
      : { first: () => ({ json: {} }), all: () => [] };
    const cebOut = vm.runInNewContext(`(function(){ ${cebCode} })()`, { $: $ceb });
    const cebJsons = cebOut.map(x => x.json);
    const batchItems = cebJsons.map((_, k) => ({ bt: 'C', k })).concat([{ bt: 'S', k: 0 }]);
    const $pipe = (splitRes) => n => n === 'Init Seats' ? { first: () => ({ json: S }) }
      : n === 'Resolve Seats' ? { first: () => ({ json: rsObj }) }
      : n === 'Close Enforcer Build' ? { all: () => cebOut }
      : n === 'Assume Check Build' ? { all: () => acxItems.map(json => ({ json })) }
      : n === 'Close Group Batch Build' ? { all: () => batchItems.map(json => ({ json })) }
      : n === 'Close Batch Split' ? { isExecuted: !!splitRes, all: () => splitRes || [] }
      : { first: () => ({ json: {} }), all: () => [] };
    const splitOut = vm.runInNewContext(`(function(){ ${cbsCode} })()`, { $: $pipe(null), $input: { all: () => batchItems.map(json => ({ json })) } });
    const restOut = vm.runInNewContext(`(function(){ ${cbrpCode} })()`, { $: $pipe(splitOut) });
    // Simulate error on slot 1 (DEFENDER copy 2) in Close Group Retry Build
    const fakeResps = batchItems.map((_, i) => i === 1 ? { json: { error: 'simulated 502' } } : { json: { choices: [{ message: { content: 'CLOSE-CONTRADICTION: NONE' } }] } });
    const retryOut = vm.runInNewContext(`(function(){ ${cgrbCode} })()`, { $: $pipe(splitOut), $input: { all: () => fakeResps } });
    return { cebJsons, splitJsons: splitOut.map(x => x.json), restJsons: restOut.map(x => x.json), retryJsons: retryOut.map(x => x.json) };
  };

  const pipe2 = runCloseBatchPipe(rsNorm);
  const pipe1 = runCloseBatchPipe(rsNoBackup);
  const uniqueRestRoutes2 = [...new Set(pipe2.restJsons.filter(x => x.has_rest).map(x => x.route_idx))];
  const uniqueRestRoutes1 = [...new Set(pipe1.restJsons.filter(x => x.has_rest).map(x => x.route_idx))];

  check('S6-6(Close Batch routing): Second-family copy:2 routes through Close Batch Primer (0 Switch dual-branch fire, unique rest routes=[0]); Retry preserves grok fam/model/:close_d2; fallback same-family stays T=0.6',
    pipe2.cebJsons.length === 4 &&
    pipe2.cebJsons[0].model === 'openai/gpt-6.2-sol' && pipe2.cebJsons[0].fam === 'openai' && pipe2.cebJsons[0].body.temperature === 0 &&
    pipe2.cebJsons[1].model === 'x-ai/grok-4.7' && pipe2.cebJsons[1].fam === 'grok' && pipe2.cebJsons[1].temperature === 0 &&
    pipe2.splitJsons.length === 4 &&
    pipe2.splitJsons[1].fam === 'grok' && pipe2.splitJsons[1].model === 'x-ai/grok-4.7' && pipe2.splitJsons[1].cache_key === 'RT-RS:close_d2' &&
    pipe2.splitJsons[3].fam === 'grok' && pipe2.splitJsons[3].cache_key === 'RT-RS:close_c2' &&
    uniqueRestRoutes2.length === 1 && uniqueRestRoutes2[0] === 0 && pipe2.restJsons.length === 1 && pipe2.restJsons[0].bt === 'S' &&
    pipe2.retryJsons.length === 1 && pipe2.retryJsons[0].fam === 'grok' && pipe2.retryJsons[0].model === 'x-ai/grok-4.7' && pipe2.retryJsons[0].cache_suffix === ':close_d2' && pipe2.retryJsons[0].body.model === 'x-ai/grok-4.7' &&
    pipe1.cebJsons[1].model === 'openai/gpt-6.2-sol' && pipe1.cebJsons[1].temperature === 0.6 &&
    pipe1.splitJsons.length === 2 && uniqueRestRoutes1.length === 1 && uniqueRestRoutes1[0] === 0,
    JSON.stringify({ split2: pipe2.splitJsons.map(x => [x.idx, x.fam, x.cache_key]), rest2: uniqueRestRoutes2, retry2: pipe2.retryJsons.map(x => [x.fam, x.model, x.cache_suffix]), split1Len: pipe1.splitJsons.length }));

  // S6-7: Judge Contradiction Build & Judge Contradiction Record second-family parity
  const jcbCode = getNodeCode(candWf, 'Judge Contradiction Build');
  const $jcb = n => n === 'Init Seats' ? { first: () => ({ json: { run_token: 'RT-JCB' } }) }
    : n === 'Resolve Seats' ? { first: () => ({ json: rsNorm }) }
    : n === 'Regrade Load' ? { isExecuted: false }
    : n === 'Final Output' ? { first: () => ({ json: F45733 }) }
    : n === 'Panel Payloads' ? { first: () => ({ json: { bodies: [JSON.stringify({ payload: { judge_seat: 'qwen4max', verdict_raw: 'CONTRADICTION -- DEFENDER -- EARLIER ([CR3], "Two verses on, the child \\"was subject unto them\\" (2:51), the \\"thy father and I\\" of 2:48.") -- LATER ([CR4], "Luke 2:48-51 keeps both: Mary\'s \\"thy father,\\" pat\\u0113r in its literal sense; the child\'s \\"my Father\'s\\"; and his hypotass\\u014d to those two.")'.replace(/\\"/g, '"').replace(/\\u0113/g, '\u0113').replace(/\\u014d/g, '\u014d') } })] } }) }
    : { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
  const jcbOut = vm.runInNewContext(`(function(){ ${jcbCode} })()`, { $: $jcb }).map(x => x.json);
  const jcrRes = runRec(jcrCandCode, { isJCR: true, buildItems: jcbOut, inputTexts: [x15Line.replace('X15', 'J1'), x15Line.replace('X15', 'J1')], F: F45733, cands: jcbOut[0].cands, cands_only: true });
  check('S6-7(JCB/JCR parity): JCB copy:2 uses enforcer2 (grok, T=0); JCR rejects Run 45733 via Check C P8 and records per-copy judge_model + model2',
    jcbOut.length === 2 &&
    jcbOut[0].model === 'openai/gpt-6.2-sol' && jcbOut[0].body.temperature === 0 &&
    jcbOut[1].model === 'x-ai/grok-4.7' && jcbOut[1].body.model === 'x-ai/grok-4.7' && jcbOut[1].body.temperature === 0 &&
    jcrRes.cec.confirmed.length === 0 && jcrRes.cec.model === 'openai/gpt-6.2-sol' && jcrRes.cec.model2 === 'x-ai/grok-4.7' &&
    jcrRes.log[0].judge_model === 'openai/gpt-6.2-sol' && jcrRes.log[1].judge_model === 'x-ai/grok-4.7',
    JSON.stringify({ jcb: jcbOut.map(x => [x.copy, x.model, x.body && x.body.temperature]), jcrModels: jcrRes.log.map(x => x.judge_model), jcrConf: jcrRes.cec.confirmed.length }));
}

(async () => {
  for (const fn of asyncTests) {
    await fn();
  }
  console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
