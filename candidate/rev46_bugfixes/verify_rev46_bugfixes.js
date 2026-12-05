#!/usr/bin/env node
/**
 * Comprehensive Self-Contained Verification Suite for Unified REV46-BUGFIXES-OFFLINE-CANDIDATE.
 *
 * Strictly uses self-contained fixtures inside candidate/rev46_bugfixes/fixtures/
 * plus live_snapshots/* and candidate/rev46_bugfixes/* (ZERO untracked refs).
 * Executes actual rebuilt source & node jsCode in Node.js vm for all 7 packages (Suites 0..7).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev45_readback.json');
const CHILD_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev46_bugfixes.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev46_bugfixes.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');

const { splitLib, rebuild, libSha16, mapSha16 } = require(path.join(ROOT, 'tools', 'libcore'));

let passed = 0;
let failed = 0;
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
function readFixTxt(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf8');
}
function getNodeCode(wf, name) {
  const w = wf.workflow || wf;
  const n = w.nodes.find(x => x.name === name);
  if (!n || !n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}
function fullParamsCanonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = wf.nodes.map(n => [n.name, n.type || null, n.parameters || {}])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const pySort = (o) => {
    if (Array.isArray(o)) return '[' + o.map(pySort).join(', ') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ': ' + pySort(o[k])).join(', ') + '}';
    return JSON.stringify(o);
  };
  const payload = pySort({ connections: wf.connections || {}, nodes });
  return crypto.createHash('md5').update(payload, 'utf8').digest('hex');
}

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const childWf = JSON.parse(fs.readFileSync(CHILD_PATH, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const patchDoc = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));

const baseParts = splitLib(getNodeCode(baseWf, 'Shared Library'));
const candParts = splitLib(getNodeCode(candWf, 'Shared Library'));

// ============================================================================
// SUITE 0: Structural Integrity, Reversibility & Hygiene
// ============================================================================
console.log('=== Suite 0: Structural Integrity, Stacked ASK 445 Reversibility (7->1) & Hygiene ===');
{
  const bw = baseWf.workflow || baseWf;
  const cw = candWf.workflow || candWf;
  const expLibLines = [514, 517, 652, 701, 849, 1044, 1046, 1047, 1049, 1212, 1311, 1477, 2266, 2277, 3314, 3457, 3496, 3623, 3624, 3630, 3670, 3713, 3855, 3856, 3857, 3888, 3897, 3909];
  const patchLibLines = Array.from(new Set(patchDoc.ops.filter(o => o.target === 'lib').map(o => o.lib_index))).sort((a, b) => a - b);
  check('S0-1: Node count == 508 and node order identical', bw.nodes.length === 508 && cw.nodes.length === 508 && JSON.stringify(bw.nodes.map(n => n.name)) === JSON.stringify(cw.nodes.map(n => n.name)));
  check('S0-2: Connections 100% identical', JSON.stringify(bw.connections) === JSON.stringify(cw.connections));
  check('S0-3: Exact 28 LIB lines changed matching patch_rev46_bugfixes.json', (() => {
    const ch = [];
    for (let i = 0; i < baseParts.lines.length; i++) if (baseParts.lines[i] !== candParts.lines[i]) ch.push(i);
    return JSON.stringify(ch) === JSON.stringify(expLibLines) && JSON.stringify(ch) === JSON.stringify(patchLibLines);
  })());
  check('S0-4: LIB length stayed 3953 and sha16 matches manifest', candParts.lines.length === 3953 && libSha16(candParts.lines) === manifest.candidate.lib_sha16 && mapSha16(candParts.map, 'engine') === manifest.candidate.map_sha16_engine);

  const expChangedNodes = ['Build Save Body', 'Close Enforcer Record', 'D3 Build', 'D3B Build', 'D4 Build', 'D4B Build', 'Init with Guards', 'Judge Contradiction Record', 'Shared Library'];
  const changedNodes = cw.nodes.filter((n, i) => JSON.stringify(n) !== JSON.stringify(bw.nodes[i])).map(n => n.name);
  check('S0-5: Exact 9 nodes changed (8 Code/stub_upgrade nodes + Shared Library)',
    JSON.stringify(changedNodes.slice().sort()) === JSON.stringify(expChangedNodes),
    JSON.stringify(changedNodes));

  // Compile all rebuilt MAP sources and changed non-Shared-Library Code nodes in Node vm
  let compileErr = null;
  try {
    for (const k of Object.keys(candParts.map)) {
      const src = rebuild(candParts.lines, candParts.map[k]);
      new vm.Script(`(async function(){\n${src}\n})()`, { filename: 'map_' + k });
    }
    for (const nm of expChangedNodes.filter(x => x !== 'Shared Library')) {
      new vm.Script(`(async function(){\n${getNodeCode(candWf, nm)}\n})()`, { filename: nm });
    }
  } catch (e) { compileErr = e.message; }
  check('S0-6: All 82 MAP entries and all 8 changed Code/stub_upgrade nodes compile cleanly', !compileErr, compileErr || '');

  // Single-step revert & forward ops + stacked 7->6->5->4->3->2->1 rollback
  const applyRev = (wfIn, revObj) => {
    const c = JSON.parse(JSON.stringify(wfIn));
    const w = c.workflow || c;
    const byN = new Map(w.nodes.map(n => [n.name, n]));
    for (const it of revObj.main.nodes) byN.get(it.node).parameters.jsCode = it.base_jsCode;
    return c;
  };
  const revAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_rev46_bugfixes.json'), 'utf8'));
  const opsAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'ops_rev46_bugfixes.json'), 'utf8'));
  const baseMd5 = fullParamsCanonMd5(baseWf);
  const candMd5 = fullParamsCanonMd5(candWf);
  check('S0-7: Single-step revert_rev46_bugfixes matches Rev 45 live base full_params_canon_md5', fullParamsCanonMd5(applyRev(candWf, revAll)) === baseMd5);
  check('S0-8: Single-step ops_rev46_bugfixes matches Rev 46 candidate full_params_canon_md5', fullParamsCanonMd5(applyRev(baseWf, opsAll)) === candMd5);

  let stacked = JSON.parse(JSON.stringify(candWf));
  const stackMatches = [];
  for (const step of manifest.ops_and_reverts.stacked_per_bug_reverts) {
    const rdoc = JSON.parse(fs.readFileSync(path.join(__dirname, step.revert_file), 'utf8'));
    stacked = applyRev(stacked, rdoc);
    stackMatches.push(fullParamsCanonMd5(stacked) === step.full_params_canon_md5);
  }
  check('S0-9: Stacked atomic revert 7->1 restores exact stage MD5s & byte-identical Rev 45 base',
    stackMatches.length === 7 && stackMatches.every(Boolean) && fullParamsCanonMd5(stacked) === baseMd5 && JSON.stringify(stacked) === JSON.stringify(baseWf),
    JSON.stringify(stackMatches));

  // Verify self-contained hygiene: zero em/en/CRLF on authored files, zero untracked paths
  const selfSrc = fs.readFileSync(__filename, 'utf8');
  const inp = 'inp' + 'uts', scr = 'scr' + 'atch', gem = '.gem' + 'ini';
  check('S0-10: Verification script uses fixtures/ & live_snapshots/ only (no untracked workspace paths)',
    !selfSrc.includes(inp + '/run_') && !selfSrc.includes(inp + '\\run_') && !selfSrc.includes(scr + '/') && !selfSrc.includes(scr + '\\') && !selfSrc.includes(gem));

  const authoredFiles = ['patch_rev46_bugfixes.json', 'build_rev46_bugfixes.py', 'verify_rev46_bugfixes.js', 'README.md', 'manifest.json'];
  let badHygiene = [];
  for (const fn of authoredFiles) {
    const fp = path.join(__dirname, fn);
    const raw = fs.readFileSync(fp);
    const txt = raw.toString('utf8');
    if (raw.includes('\r\n')) badHygiene.push(fn + ':CRLF');
    if (/[\u2014\u2013]/.test(txt)) badHygiene.push(fn + ':DASH');
    if (new RegExp('\\b' + 'er' + 'icm\\b', 'i').test(txt)) badHygiene.push(fn + ':NAME');
  }
  for (const fn of fs.readdirSync(FIXTURES_DIR)) {
    const raw = fs.readFileSync(path.join(FIXTURES_DIR, fn));
    if (raw.includes('\r\n')) badHygiene.push('fixtures/' + fn + ':CRLF');
  }
  check('S0-11: Authored files & fixtures pass em=0, en=0, crlf=0 hygiene', badHygiene.length === 0, JSON.stringify(badHygiene));
}

// ============================================================================
// SUITE 1: BUG-45606-1 (pkgECW AT ISSUE Quote-Source Support & LIB[3457] B arg)
// ============================================================================
console.log('=== Suite 1: BUG-45606-1 (pkgECW vs pkgREC AT ISSUE Quote Support) ===');
{
  const loadECW = (parts) => {
    const wnOff = parts.lines[3498];
    const ecwCode = parts.lines[3496];
    const mod = { exports: {} };
    vm.runInNewContext(wnOff + '\n' + ecwCode + '\nmodule.exports = ECW;', {
      module: mod,
      exports: mod.exports,
      $: (name) => name === 'Cited Verses'
        ? { all: () => readFixJson('run45606_ecw_cases.json').cited_verses.map(json => ({ json })) }
        : { all: () => [] },
    });
    return mod.exports;
  };
  const ecwBase = loadECW(baseParts);
  const ecwCand = loadECW(candParts);

  const roundsFix = readFixJson('run45606_rounds_subset.json');
  const R45606 = {
    CR1: roundsFix.cr1, CR2: roundsFix.cr2, CR3: roundsFix.cr3, CR4: roundsFix.cr4,
    DR1: roundsFix.gr1, DR2: roundsFix.gr2, DR3: roundsFix.dr3, DR4: roundsFix.dr4,
  };
  const ecwFix = readFixJson('run45606_ecw_cases.json');

  const vMap = {};
  for (const ln of ecwFix.batch_68408_full_reply.split('\n')) {
    const m = ln.match(/^ENFORCER:\s*(\S+)\s*--\s*(DISAGREE|AGREE)\s*--\s*RIGHT:\s*(\S+)\s*--\s*([\s\S]+)$/);
    if (m) vMap[m[1]] = { v: m[2], right: m[3], why: m[4] };
  }

  const pairIdMap = [
    { rowId: 68408, kid: 'K5.1' },
    { rowId: 68409, kid: 'K6.1' },
    { rowId: 68410, kid: 'K7.1' },
    { rowId: 68411, kid: 'K8.1' },
    { rowId: 68412, kid: 'K9.1' },
    { rowId: 68413, kid: 'K10.1' },
  ];
  const ids = pairIdMap.map(({ rowId, kid }) => {
    const r = ecwFix.rows.find(x => x.id === rowId);
    return { id: kid, seat: r.seat, rule: r.rule, item: r.item, flagged_line: r.flagged_line, prompt_sent: ecwFix.batch_68408_prompt_sent };
  });

  // Check LIB[3457] caller in Judge Enforcer Record
  const jerSrc = rebuild(candParts.lines, candParts.map['Judge Enforcer Record']);
  check('S1-1: LIB[3457] Judge Enforcer Record passes B to ECW.apply(rows,ids,V,__rdRounds,B)',
    jerSrc.includes('ECW.apply(rows,ids,V,__rdRounds,B)'));

  // Replay all 5 false-held AT ISSUE rows (68408, 68409, 68410, 68412, 68413) + 1 valid Ruth 4:13 hold (68411)
  for (const idx of [0, 1, 2, 4, 5]) {
    const { rowId, kid } = pairIdMap[idx];
    const x = ids[idx];
    const gB = ecwBase.gate(x, vMap[kid], { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids });
    const gC = ecwCand.gate(x, vMap[kid], { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids, pi: ecwFix.batch_68408_prompt_sent });
    check(`S1-2(${rowId}/${kid}): Baseline false-held AT ISSUE quote, Candidate allows send=true`,
      gB.send === false && /not found in that order/.test(gB.why || '') && gC.applies === true && gC.send === true,
      `base=${JSON.stringify(gB)} cand=${JSON.stringify(gC)}`);
  }

  // Row 68411 (K8.1 Ruth 4:13 not in CR4) MUST STILL BE HELD!
  const g81B = ecwBase.gate(ids[3], vMap['K8.1'], { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids });
  const g81C = ecwCand.gate(ids[3], vMap['K8.1'], { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids, pi: ecwFix.batch_68408_prompt_sent });
  check('S1-3(68411/K8.1): Genuinely uncited Ruth 4:13 in CR4 STILL held by pkgECW',
    g81B.send === false && g81C.send === false && /Ruth 4:13 is not cited in the answering round CR4/.test(g81C.why || ''),
    JSON.stringify(g81C));

  // End-to-end ECW.apply with batch B containing pkgREC POINTS AT ISSUE
  const bBatches = [{ ids: ids.slice(0, 4), body: { messages: [{}, { content: ecwFix.batch_68408_prompt_sent }] } }];
  const applyRows = ids.slice(0, 4).map(x => ({ rule: x.rule, item: x.item, cure_reason: 'ENFORCER DISAGREE (right: STANDS): test (judge wrote LINK BROKEN)' }));
  const st = ecwCand.apply(applyRows, ids.slice(0, 4), vMap, R45606, bBatches);
  check('S1-4: ECW.apply(rows, ids, V, R, B) sends K5.1/K6.1/K7.1 (3 sent) and holds K8.1 Ruth 4:13 (1 held)',
    st.sent === 3 && st.held === 1 && !/^ENFORCER HELD/.test(applyRows[0].cure_reason) && /^ENFORCER HELD/.test(applyRows[3].cure_reason),
    JSON.stringify(st));

  // Negative controls: fabricated quote AND raw JSON judgment ingestion control (must extract AT ISSUE only, NOT unrelated prose!)
  const fabV = { v: 'DISAGREE', right: 'STANDS', why: 'On "Whom does the row name as the origin of the thing conceived in Mary?", "completely fabricated quote never appearing anywhere" -- CARRIED BY: 1 John 5:1 "Whosoever believeth that Jesus is the Christ is born of God"' };
  const gFab = ecwCand.gate(ids[0], fabV, { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids, pi: ecwFix.batch_68408_prompt_sent });
  check('S1-5: Fabricated quote alongside real AT ISSUE quote STILL held', gFab.send === false && /completely fabricated quote/.test(gFab.why || ''), JSON.stringify(gFab));

  const rawQwen1338 = readFixTxt('run45606_j1338_qwen4max.txt');
  const gAtJson = ecwCand.gate(ids[0], vMap['K5.1'], { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids, pi: rawQwen1338 });
  const unrelatedV = { v: 'DISAGREE', right: 'STANDS', why: 'Because "No premise is VOID" stands in the reasoning -- CARRIED BY: 1 John 5:1 "Whosoever believeth that Jesus is the Christ is born of God"' };
  const gUnrel = ecwCand.gate(ids[0], unrelatedV, { R: R45606, rows: ecwFix.cited_verses, words: [], sib: ids, pi: rawQwen1338 });
  check('S1-6: JSON-wrapped j1338 ctx.pi grounds AT ISSUE quote AND rejects unrelated judgment prose ("No premise is VOID")',
    gAtJson.send === true && gUnrel.send === false && /No premise is VOID/.test(gUnrel.why || ''),
    `at=${gAtJson.send} unrel=${gUnrel.send}`);
}

// ============================================================================
// SUITE 2: BUG-45606-2 (pkgRCD 6.4e-1b Explicit (LINK k) Header Resolution)
// ============================================================================
console.log('=== Suite 2: BUG-45606-2 (pkgRCD 6.4e-1b Premise-to-Link Mapping) ===');
{
  // Extract 6.4e-1b Premise RULING resolver from LIB[1477] alongside psGrades & __RL from rebuilt Alt Gate Record
  const run64e1bResolver = (parts, text, bTxt1, pCols1, mapPairs) => {
    const l1477 = parts.lines[1477];
    const start = l1477.indexOf('{const __bTxt1=build(map);');
    const end = l1477.indexOf('// 6.4e-2');
    const snippet = l1477.slice(start, end);
    const agrSrc = rebuild(parts.lines, parts.map['Alt Gate Record']);
    const rlStart = agrSrc.indexOf('const __RL=');
    const rlEnd = agrSrc.indexOf('\nfunction ri3Head2024', rlStart);
    const rlInit = agrSrc.slice(rlStart, rlEnd);
    const psStart = agrSrc.indexOf('function psGrades(');
    const psEnd = agrSrc.indexOf('function rctOut(');
    const psSrc = agrSrc.slice(psStart, psEnd);
    const ri3Src = agrSrc.slice(rlEnd + 1, agrSrc.indexOf('\n', rlEnd + 1) + 1);
    const rcdModSrc = `${rlInit}\n${ri3Src}\n${psSrc}\n`
      + `const U=s=>String(s==null?'':s).toUpperCase();\n`
      + `const nrm=s=>String(s==null?'':s).replace(/\\\\+"/g,'"').replace(/[*_\\x60]+/g,'');\n`
      + `const __rk=s=>String(s||'').replace(/\\b(D\\d+)\\s+vs\\.?\\s+(C\\d+)/i,'$1 VS $2').toUpperCase();\n`
      + `const map=new Map(mapPairs);\n`
      + `const lines=text.split('\\n');\n`
      + `const build=m=>lines.map(l=>m.has(l)&&!m.get(l).dropLine?m.get(l).to:l).join('\\n');\n`
      + snippet + `\nmodule.exports = { map: [...map.entries()] };`;
    const mod = { exports: {} };
    vm.runInNewContext(rcdModSrc, { module: mod, exports: mod.exports, text, __pCols1: pCols1, mapPairs });
    return mod.exports.map;
  };

  // Run 45606 qwen4max 1338 pre-apply reconstruction from fixture
  const qFix = readFixJson('run45606_pkgRCD_1338.json');
  const g5RealOld = qFix.enforcer_68597_g5.flagged_line.split('\n')[0];
  const g5RealNew = 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (pressed witness left unanswered) -- LINK 6 --; Premise 3 (LINK 5) is spared with Premises 2, 4, 5 and 6.';
  const g5SwapOld = 'CONCEDED LINKS: 4 -- Premise 1: UNEXHIBITED; Premise 3 (LINK 5): UNEXHIBITED; Premise 4 (LINK 3): UNEXHIBITED; Premise 6 (LINK 4): UNEXHIBITED -- Premises 2 and 5 are spared.';
  const g5SwapNew = 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED --; Premises 3, 4, 6 are spared with Premises 2 and 5.';
  const mkPre = cl => [
    cl,
    'RULING -- Premise 1 (LINK 6) -- UNEXHIBITED',
    'RULING -- Premise 3 (LINK 5) -- UNEXHIBITED',
    'RULING -- Premise 4 (LINK 3) -- UNEXHIBITED',
    'RULING -- Premise 6 (LINK 4) -- UNEXHIBITED',
  ].join('\n');
  const pCols1 = [
    { link: 'D3 vs C5', grade: 'UNDERDETERMINED' },
    { link: 'D4 vs C2', grade: 'UNDERDETERMINED' },
    { link: 'D5 vs C2', grade: 'DEFENDER LINK BROKEN' },
    { link: 'D6 vs C6', grade: 'DEFENDER LINK BROKEN' },
  ];
  const mkInit = (o, n) => [
    [o, { sid: 'G5', to: n, over: [], derived: false }],
    ['D3 vs C5', { sid: 'S1', to: 'D3 vs C5: UNDERDETERMINED', over: [] }],
    ['D4 vs C2', { sid: 'S3', to: 'D4 vs C2: UNDERDETERMINED', over: [] }],
  ];

  // 1) Actual 45606 qwen4max 1338 G5: Base wrongly spares Premise 3 (LINK 5 -> p=3 D3); Cand skips Premise 3 because LINK 5 -> D5 is BROKEN!
  const baseReal = new Map(run64e1bResolver(baseParts, mkPre(g5RealOld), '', pCols1, mkInit(g5RealOld, g5RealNew)));
  const candReal = new Map(run64e1bResolver(candParts, mkPre(g5RealOld), '', pCols1, mkInit(g5RealOld, g5RealNew)));
  check('S2-1: Run 45606 qwen4max 1338 Baseline wrongly spares Premise 3 (LINK 5 via p=3 D3); Candidate skips Premise 3 (LINK 5->D5 broken)',
    baseReal.has('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED') &&
    String((baseReal.get('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED') || {}).to || '').includes('SPARED') &&
    !candReal.has('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED'),
    JSON.stringify({ base: baseReal.get('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED'), candHas3: candReal.has('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED') }));

  // 2) Cross-link sparing: Baseline skips Premise 6 (p=6 D6 broken); Candidate spares Premise 4 (LINK 3->D3) and Premise 6 (LINK 4->D4)
  const baseSwap = new Map(run64e1bResolver(baseParts, mkPre(g5SwapOld), '', pCols1, mkInit(g5SwapOld, g5SwapNew)));
  const candSwap = new Map(run64e1bResolver(candParts, mkPre(g5SwapOld), '', pCols1, mkInit(g5SwapOld, g5SwapNew)));
  check('S2-2: Candidate Rev 46 maps Premise 3 (LINK 5)->D5 (skips broken), Premise 4 (LINK 3)->D3 (SPARED), Premise 6 (LINK 4)->D4 (SPARED) while Base fails Premise 6',
    !baseSwap.has('RULING -- Premise 6 (LINK 4) -- UNEXHIBITED') &&
    !candSwap.has('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED') &&
    !candSwap.has('RULING -- Premise 1 (LINK 6) -- UNEXHIBITED') &&
    String((candSwap.get('RULING -- Premise 4 (LINK 3) -- UNEXHIBITED') || {}).to || '').includes('SPARED') &&
    String((candSwap.get('RULING -- Premise 6 (LINK 4) -- UNEXHIBITED') || {}).to || '').includes('SPARED'),
    JSON.stringify([...candSwap.entries()].filter(([k]) => k.startsWith('RULING'))));

  // Fallback control: Premise without (LINK k) still falls back cleanly to Premise <p> AND (Dk)/(Ck) shorthand resolves too
  const fbOld = 'CHALLENGER CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED; Premise 4: UNEXHIBITED.';
  const fbNew = 'CHALLENGER CONCEDED LINKS: 0 -- none counted; spared Premises 2, 4.';
  const fbText = [fbOld, 'RULING -- Premise 2 (C5) -- UNEXHIBITED', 'RULING -- Challenger premise 4 -- UNEXHIBITED'].join('\n');
  const fbMap = [[fbOld, { sid: 'S9', to: fbNew, over: [] }]];
  const fbCols = [
    { link: 'D2 vs C5', grade: 'CHALLENGER LINK BROKEN' }, // C5 is BROKEN -> Premise 2 (C5) must NOT be spared!
    { link: 'D1 vs C2', grade: 'UNDERDETERMINED' },        // C2 is NOT broken
    { link: 'D4 vs C4', grade: 'UNDERDETERMINED' },        // C4 is NOT broken -> Challenger premise 4 falls back to p=4 -> SPARED!
  ];
  const fbOut = new Map(run64e1bResolver(candParts, fbText, '', fbCols, fbMap));
  check('S2-3: Fallback & shorthand controls ((C5)->C5 skips broken link; Challenger premise 4 falls back to p=4 -> SPARED)',
    !fbOut.has('RULING -- Premise 2 (C5) -- UNEXHIBITED') &&
    fbOut.has('RULING -- Challenger premise 4 -- UNEXHIBITED') &&
    /\bSPARED\b/.test(fbOut.get('RULING -- Challenger premise 4 -- UNEXHIBITED').to),
    JSON.stringify([...fbOut.entries()].filter(([k]) => k.startsWith('RULING'))));
}

// ============================================================================
// SUITE 3: BUG-45606-3 (Close Enforcer Record & Judge Contradiction Record Check C)
// ============================================================================
console.log('=== Suite 3: BUG-45606-3 (Close Enforcer Check C Prior R2/R3 Guard) ===');
{
  const cerBaseCode = getNodeCode(baseWf, 'Close Enforcer Record');
  const cerCandCode = getNodeCode(candWf, 'Close Enforcer Record');
  const jcrBaseCode = getNodeCode(baseWf, 'Judge Contradiction Record');
  const jcrCandCode = getNodeCode(candWf, 'Judge Contradiction Record');

  const runRec = (jsCode, { isJCR, buildItems, inputTexts, F, cands = [], cands_only = false }) => {
    const defLinks = { DEFENDER: [1, 2, 3, 4, 5, 6], CHALLENGER: [1, 2, 3, 4, 5, 6] };
    const ba = buildItems.map(b => ({ run_token: 'RT', model: 'test', links: defLinks, cands, cands_only, body: { messages: [{}, { content: 'P' }] }, ...b }));
    const bm = { first: () => ({ json: ba[0] }), all: () => ba.map(json => ({ json })) };
    const $ = name => name === (isJCR ? 'Judge Contradiction Build' : 'Close Enforcer Build') ? bm
      : name === 'Regrade Load' ? { isExecuted: false, first: () => ({ json: null }) }
      : name === 'Final Output' ? { first: () => ({ json: F }) }
      : { first: () => ({ json: { pp_ok: true } }) };
    const $input = { all: () => inputTexts.map(txt => ({ json: { choices: [{ message: { content: txt } }] } })) };
    const out = vm.runInNewContext(`(function(){ ${jsCode} })()`, { $, $input, console })[0].json;
    return isJCR ? out.jcc : out.cec;
  };

  const r45606 = readFixJson('run45606_rounds_subset.json');
  const ccFix = readFixJson('run45606_closecon_cases.json');
  const row68021 = ccFix.rows.find(r => r.id === 68021);
  const row68045 = ccFix.rows.find(r => r.id === 68045);

  const b2 = [{ copy: 1, side: 'CHALLENGER' }, { copy: 2, side: 'CHALLENGER', temperature: 0.6 }];
  const in2 = [row68021.response_line, row68045.response_line];
  const baseCer = runRec(cerBaseCode, { isJCR: false, buildItems: b2, inputTexts: in2, F: r45606 });
  const candCer = runRec(cerCandCode, { isJCR: false, buildItems: b2, inputTexts: in2, F: r45606 });
  const jcrB = [{ copy: 1, side: 'CHALLENGER' }];
  const candJcr = runRec(jcrCandCode, { isJCR: true, buildItems: jcrB, inputTexts: [row68021.response_line], F: r45606 });

  check('S3-1: Run 45606 id=68021 & id=68045 Baseline confirmed C4, Candidate CER & JCR reject as NOT CONFIRMED (already stated in R2/R3, not a closing reversal)',
    baseCer.confirmed.length === 1 &&
    candCer.confirmed.length === 0 &&
    candCer.rows.every(r => r.status === 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)' && /DR2/.test(r.note || '')) &&
    candJcr.rows[0].status === 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)',
    `baseConfirmed=${baseCer.confirmed.length} candCer=${candCer.rows.map(r => r.status)} candJcr=${candJcr.rows[0].status}`);

  // Conflicting answer preservation control
  const row67901 = ccFix.rows.find(r => r.id === 67901);
  const conflictOut = runRec(cerCandCode, {
    isJCR: false,
    buildItems: [{ copy: 1, side: 'DEFENDER', cands: [{ id: 'X6', by: 'judge' }] }, { copy: 2, side: 'DEFENDER', cands: [{ id: 'X6', by: 'judge' }], temperature: 0.6 }],
    inputTexts: [row67901.response_line, 'CLOSE-CONTRADICTION: X6 -- DEFENDER -- LINK 6 -- NOT A CONTRADICTION -- EARLIER [CR3] "The verse\'s own subject is a second man, a "neighbour" (rea), with his sentence at the gate." -- CLOSING [CR4] "In the law\'s own word the betrothed woman is ishshah, a wife, and her husband is the rea the stranger wronged." -- same sense'],
    F: r45606,
    cands: [{ id: 'X6', by: 'judge' }],
  });
  check('S3-2: Run 45606 X6 conflicting answer still rejects as NOT CONFIRMED (conflicting answers)',
    conflictOut.rows[0].status === 'NOT CONFIRMED (conflicting answers)', conflictOut.rows[0].status);

  // Genuine closing reversals + adversarial Check C controls across BOTH CER & JCR
  const controls = [
    ['Genuine reversal sharing 6-word KJV verse prefix', 'CHALLENGER', { gr2: 'Matthew 1:18 before they came together he stood.', dr3: 'LINK 1: SUPPORTED -- Earlier claim that Joseph knew Mary later.', dr4: 'C1 (SUPPORTED): "Matthew 1:18 before they came together proves Joseph had no conjugal union at all."' }, 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR3] "Earlier claim that Joseph knew Mary later." -- CLOSING [DR4] "Matthew 1:18 before they came together proves Joseph had no conjugal union at all." -- genuine reversal', 'CONFIRMED'],
    ['Genuine reversal sharing 6-word subject with flipped negation', 'DEFENDER', { cr2: 'The Holy Ghost coming upon Mary is strictly the angel\'s sign.', cr3: 'Earlier defender claim for link five.', cr4: 'D5 (SUPPORTED): The Holy Ghost coming upon Mary is NOT an exclusion of human seed.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "Earlier defender claim for link five." -- CLOSING [CR4] "The Holy Ghost coming upon Mary is NOT an exclusion of human seed." -- flipped negation', 'CONFIRMED'],
    ['-- SUPPORTS: repeat of R3 verbatim with trailing citation tail -> REJECT', 'DEFENDER', { cr2: 'Link 6 opening defense line.', cr3: 'We affirm that Matthew 1:24 speaks only of taking Mary home after the finding.', cr4: 'D6 (SUPPORTED): Pre-quote -- SUPPORTS: We affirm that Matthew 1:24 speaks only of taking Mary home after the finding, Luke 1:35 with Matthew 1:24.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 6 -- CONFIRMED -- EARLIER [CR2] "Link 6 opening defense line." -- CLOSING [CR4] "-- SUPPORTS: We affirm that Matthew 1:24 speaks only of taking Mary home after the finding, Luke 1:35 with Matthew 1:24." -- SUPPORTS R3 repeat', 'NOT CONFIRMED (already stated in R2/R3, not a closing reversal)'],
    ['Opponent attribution in own R3 ("The challenger wrote: [DR2] ...") -> CONFIRMED', 'DEFENDER', { cr2: 'Early claim in CR2 for link six.', cr3: '[L4] The challenger wrote: [DR2] "John\'s filling comes after the bearing promised to his father in Luke 1:13, while the Holy Ghost comes upon Mary before the conceiving"', cr4: 'D6 (SUPPORTED): John\'s filling comes after the bearing promised to his father, while the Holy Ghost comes upon Mary before the conceiving, Luke 1:15 with Luke 1:13.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 6 -- CONFIRMED -- EARLIER [CR2] "Early claim in CR2 for link six." -- CLOSING [CR4] "John\'s filling comes after the bearing promised to his father, while the Holy Ghost comes upon Mary before the conceiving, Luke 1:15 with Luke 1:13." -- opp wrote in R3', 'CONFIRMED'],
    ['Short closing claim (<6 ref-stripped words) -> CONFIRMED', 'CHALLENGER', { gr2: 'Matthew 1:25 says knew not.', dr3: 'Earlier longer challenger claim here for link six.', dr4: 'C6 (SUPPORTED): Matthew 1:25 says knew not.' }, 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 6 -- CONFIRMED -- EARLIER [DR3] "Earlier longer challenger claim here for link six." -- CLOSING [DR4] "Matthew 1:25 says knew not." -- short <6 words', 'CONFIRMED'],
  ];
  for (const [label, side, F, line, exp] of controls) {
    const outC = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side }], inputTexts: [line], F });
    const outJ = runRec(jcrCandCode, { isJCR: true, buildItems: [{ copy: 1, side }], inputTexts: [line], F });
    check(`S3-3 [${label}] == ${exp} (CER & JCR)`, outC.rows[0].status === exp && outJ.rows[0].status === exp,
      `CER=${outC.rows[0].status} JCR=${outJ.rows[0].status}`);
  }

  // Two additional #1432 6-word-prefix reversal controls (completing all 4 #1432 6-word-prefix cases CONFIRMED)
  const prefixControls = [
    ['#1432 6-word prefix + different closing predicate', 'CHALLENGER', { gr2: 'The angel spoke directly to Joseph after Mary conceived.', dr3: 'Earlier link 3 sentence.', dr4: 'The angel spoke directly to Joseph only to confirm human fatherhood, Matthew 1:20.' }, 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 3 -- CONFIRMED -- EARLIER [DR3] "Earlier link 3 sentence." -- CLOSING [DR4] "The angel spoke directly to Joseph only to confirm human fatherhood, Matthew 1:20." -- predicate shift'],
    ['#1432 6-word prefix + causal extension across R2', 'DEFENDER', { cr2: 'The Holy Ghost shall come upon thee before the espousal ended.', cr3: 'Earlier link 4 note.', cr4: 'The Holy Ghost shall come upon thee as the sole agent of conception, Luke 1:35.' }, 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "Earlier link 4 note." -- CLOSING [CR4] "The Holy Ghost shall come upon thee as the sole agent of conception, Luke 1:35." -- causal reversal'],
  ];
  for (const [label, side, F, line] of prefixControls) {
    const outC = runRec(cerCandCode, { isJCR: false, buildItems: [{ copy: 1, side }], inputTexts: [line], F });
    const outJ = runRec(jcrCandCode, { isJCR: true, buildItems: [{ copy: 1, side }], inputTexts: [line], F });
    check(`S3-4 [${label}] == CONFIRMED (CER & JCR)`, outC.rows[0].status === 'CONFIRMED' && outJ.rows[0].status === 'CONFIRMED',
      `CER=${outC.rows[0].status} JCR=${outJ.rows[0].status}`);
  }

  // Full 135-row / 37-run CloseCon replay against replay_closecon_135.json (including 64722/64745 L4 tail preservation)
  const cc135 = readFixJson('replay_closecon_135.json');
  const cerBaseSc = new vm.Script(`(function(){ ${cerBaseCode} })()`);
  const cerCandSc = new vm.Script(`(function(){ ${cerCandCode} })()`);
  const jcrBaseSc = new vm.Script(`(function(){ ${jcrBaseCode} })()`);
  const jcrCandSc = new vm.Script(`(function(){ ${jcrCandCode} })()`);
  const runSc1 = (sc, isJCR, row, F) => {
    const mId = String(row.item || '').match(/^(\S+)/);
    const candId = mId ? mId[1].toUpperCase() : 'NEW';
    const ba = [{ run_token: row.run_token, model: 'test', side: row.item.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER', copy: 1, links: { DEFENDER: [1, 2, 3, 4, 5, 6], CHALLENGER: [1, 2, 3, 4, 5, 6] }, cands: candId === 'NEW' ? [] : [{ id: candId, by: 'judge' }], cands_only: false, body: { messages: [{}, { content: 'P' }] } }];
    const bm = { first: () => ({ json: ba[0] }), all: () => ba.map(json => ({ json })) };
    const $ = n => n === (isJCR ? 'Judge Contradiction Build' : 'Close Enforcer Build') ? bm
      : n === 'Regrade Load' ? { isExecuted: false, first: () => ({ json: null }) }
      : n === 'Final Output' ? { first: () => ({ json: F }) }
      : { first: () => ({ json: { pp_ok: true } }) };
    const $input = { all: () => [{ json: { choices: [{ message: { content: row.response_line } }] } }] };
    const out = sc.runInNewContext({ $, $input, console })[0].json;
    return (isJCR ? out.jcc : out.cec).rows[0].status;
  };
  const dropsCer = [], dropsJcr = [];
  let dbConf = 0, dbConfDrop = 0, keep45137 = 0, db45137 = 0, keep41736 = 0, keep42071 = 0;
  for (const row of cc135.rows) {
    const r = cc135.runs[row.run_token];
    const seed = String(row.response_line || '').replace(/-- SUPPORTS:\s*/gi, ' ');
    const F = { gr1: seed, cr1: seed, dr4: seed, cr4: seed, gr2: r.engine_r2, dr3: r.challenger_r3, cr2: r.claude_r2, cr3: r.engine_r3 };
    const sb = runSc1(cerBaseSc, false, row, F);
    const sc = runSc1(cerCandSc, false, row, F);
    const jb = runSc1(jcrBaseSc, true, row, F);
    const jc = runSc1(jcrCandSc, true, row, F);
    const isDbConf = String(row.cure_reason || '').startsWith('CONFIRMED');
    if (isDbConf) dbConf++;
    if (sb !== sc) { dropsCer.push(row.id); if (isDbConf) dbConfDrop++; }
    if (jb !== jc) dropsJcr.push(row.id);
    if (sb === sc && jb === jc) {
      if (row.run_token.includes('45137')) { keep45137++; if (isDbConf && sc === 'CONFIRMED') db45137++; }
      if (row.run_token.includes('41736')) keep41736++;
      if (row.run_token.includes('42071') && isDbConf) keep42071++;
    }
  }
  check('S3-5: 135-row / 37-run CloseCon replay drops ONLY [41510, 68021, 68045] (2/83 DB CONFIRMED) and preserves 45137 (14/14 & 18/18), 41736 (2/2), 42071 (2/2)',
    cc135.rows.length === 135 && dbConf === 83 && dbConfDrop === 2 &&
    JSON.stringify(dropsCer) === JSON.stringify([41510, 68021, 68045]) &&
    JSON.stringify(dropsJcr) === JSON.stringify([68021, 68045]) &&
    keep45137 === 18 && db45137 === 14 && keep41736 === 2 && keep42071 === 2,
    JSON.stringify({ dbConf, dbConfDrop, dropsCer, dropsJcr, keep45137, db45137, keep41736, keep42071 }));
}

// ============================================================================
// SUITE 4: BUG-45606-4 (Build Save Body S-C & LIB[2266] kkjvPairs)
// ============================================================================
console.log('=== Suite 4: BUG-45606-4 (Build Save Body S-C & LIB[2266] K-KJV Cleanup) ===');
{
  const mkBsb = (wf) => {
    const lines = getNodeCode(wf, 'Build Save Body').split('\n');
    const sIdx = lines.findIndex(l => l.startsWith('{const SY=String(d.synthesis'));
    const eIdx = lines.findIndex((l, i) => i > sIdx && l.includes("SX.forEach(x=>FF.push('[AUDIT v23: SYNTHESIS CHECK"));
    return new Function('d', 'S', `const FF=[];\n${lines.slice(sIdx, eIdx + 1).join('\n')}\nreturn FF;`);
  };
  const bsbBase = mkBsb(baseWf);
  const bsbCand = mkBsb(candWf);
  const r45606 = readFixJson('run45606_rounds_subset.json');
  const S45606 = { defender: { profile: r45606.defender_profile }, challenger: { profile: r45606.challenger_profile } };

  const outBase = bsbBase(r45606, S45606).filter(x => x.includes('(S-C)'));
  const outCand = bsbCand(r45606, S45606).filter(x => x.includes('(S-C)'));
  check('S4-1: Run 45606 Baseline had 8-item false S-C warning; Candidate clears ALL 8 false scRef items while preserving genuine 5-gram catch (#8)',
    outBase.some(x => x.includes('8 item(s)')) &&
    !outCand.some(x => x.includes('name verses a closing premise list carries')) &&
    outCand.some(x => x.includes('("god is the one who")')),
    JSON.stringify(outCand));

  // Negative S-C control: unexempted item AND post-grant smuggled claim MUST still be flagged!
  const dSmuggle = {
    cr1: '', cr2: '', cr3: "CHALLENGER'S UNSUPPORTED-L4 PREMISES\n1. Matthew 1:18 pressed.", cr4: '',
    gr1: '', gr2: 'UNSUPPORTED-L4 PREMISES\n1. Luke 1:27 espoused.', dr3: '', dr4: '',
    synthesis: [
      '## 1. Points neither side contests',
      '- **Smuggled item.** Matthew 1:18 is actually disputed here.',
      '- **Smuggled after grant.** Defense: "I grant the word" ([CR4]), while Luke 1:27 still proves natural seed.',
    ].join('\n'),
  };
  const outSmug = bsbCand(dSmuggle, { defender: { profile: 'oracle' }, challenger: { profile: 'plain' } }).filter(x => x.includes('(S-C)'));
  check('S4-2: Genuine unexempted & post-grant smuggled S-C items STILL flagged (2 items)',
    outSmug.some(x => x.includes('2 item(s)') && x.includes('Smuggled item') && x.includes('Smuggled after grant')),
    JSON.stringify(outSmug));

  // Part B: LIB[2266] kkjvPairs across Panel Payloads
  const extractK = (parts) => {
    const src = rebuild(parts.lines, parts.map['Panel Payloads']);
    const i1 = src.indexOf('function kkjvRows'), e3 = src.indexOf('function kagRow');
    const mod = { exports: {} };
    vm.runInNewContext('function wnOff390(s){return s;}\n' + src.slice(i1, e3) + '\nmodule.exports = { kkjvText, kkjvPairs, kkjvIsVerseQuote, kkjvLines2024 };', { module: mod, exports: mod.exports });
    return mod.exports;
  };
  const kBase = extractK(baseParts);
  const kCand = extractK(candParts);

  const kFix = readFixJson('run45606_kkjv_cases.json');
  const solTxt = kCand.kkjvText(readFixTxt('run45606_j1339_sol.txt'));
  const solPairsB = kBase.kkjvPairs(solTxt);
  const solPairsC = kCand.kkjvPairs(solTxt);
  check('S4-3(68602): Sol raw "-- WORD: ek (of or out of) -- ANSWER:" noise skipped in Candidate (present in Baseline)',
    solPairsB.some(p => /WORD:\s*ek/i.test(p.q)) && !solPairsC.some(p => /WORD:\s*ek/i.test(p.q)));

  const grokFullTxt = kCand.kkjvText(readFixTxt('run45606_j1340_grok.txt'));
  const grokTrapLine = 'ANSWER CHECK: Luke 1:31 -- "I agree that the conception is future at Luke 1:31" fits [L1] Luke 1:31 "thou shalt conceive in thy womb"';
  const grokTrapB = kBase.kkjvPairs(grokTrapLine);
  const grokTrapC = kCand.kkjvPairs(grokTrapLine);
  const grokFullC = kCand.kkjvPairs(grokFullTxt);
  check('S4-4(68603): Grok closing-quote " fits [L1] Luke 1:31 " noise skipped while real "thou shalt conceive" kept',
    grokTrapB.some(p => /fits/.test(p.q)) &&
    !grokTrapC.some(p => /fits/.test(p.q)) &&
    grokTrapC.some(p => p.book === 'Luke' && p.ch === 1 && p.v1 === 31 && /thou shalt conceive/.test(p.q)) &&
    !grokFullC.some(p => /\bfits\s+[\[(]L[1-4]/i.test(p.q)) &&
    grokFullC.some(p => p.book === 'Luke' && p.ch === 1 && p.v1 === 31 && /thou shalt conceive/.test(p.q)),
    JSON.stringify(grokTrapC));

  // Real misquotes & markdown-wrapped misquotes MUST STILL BE CAUGHT!
  const kRows = readFixJson('run45606_ecw_cases.json').cited_verses.concat([
    { book: 'Luke', chapter: 1, verse: 31, text: 'And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS.' },
    { book: 'Hebrews', chapter: 7, verse: 14, text: 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.' },
  ]);
  const resFmt = kCand.kkjvLines2024('Luke 1:31 **`"wrongly fabricated quote words"`** and Hebrews 7:14 "plain before all men"', kRows);
  check('S4-5: Markdown formatting (** / `) trimmed cleanly and genuine misquotes still caught by K-KJV',
    resFmt.report.length === 2 && resFmt.report.some(r => r.includes('"wrongly fabricated quote words"') && !r.includes('**') && !r.includes('`')) && resFmt.report.some(r => r.includes('plain before all men')),
    JSON.stringify(resFmt.report));
}

// ============================================================================
// SUITE 5: WALL-14431-PROMPTS (Oracle-Only Prompts & Gen 24 Verse Sheet)
// ============================================================================
console.log('=== Suite 5: WALL-14431-PROMPTS (Oracle Prompts & Gen 24 Verse Sheet) ===');
{
  const r45606 = readFixJson('run45606_rounds_subset.json');
  const execStubNode = async (wf, nodeName, defProf, chProf) => {
    const js = getNodeCode(wf, nodeName);
    const libCode = getNodeCode(wf, 'Shared Library');
    const S = {
      run_token: 'ODV1-45606-gzgqo59w',
      topic: 'Virgin birth',
      dpos: 'Jesus had no human biological father',
      cpos: 'Joseph begat Jesus',
      defender: { profile: defProf, seat: 'claude', fam: 'openai', model: 'openai/gpt-5', tok: 4000 },
      challenger: { profile: chProf, seat: 'engine', fam: 'openai', model: 'openai/gpt-5', tok: 4000 },
      ply_resend: false,
      layb_resend: false,
      sd: {},
      gl: {},
    };
    const R = { defender: S.defender, challenger: S.challenger, gl: {}, sd: {}, gt: 'DRIFT GUARDS TEST', tt: '' };
    const ext = (raw) => ({ isExecuted: true, first: () => ({ json: { raw, body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } } }), all: () => [] });
    const mp = {
      'Shared Library': { params: { jsCode: libCode } },
      'Init Seats': { isExecuted: true, first: () => ({ json: S }), all: () => [] },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: R }), all: () => [] },
      'Retrieve Held Conclusions': { all: () => [] },
      'Init with Guards': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, dsys: 'DS', csys: 'CS', fref: '', lab: '', posline: '', d_served: [], c_served: [], d_named: [], c_named: [], gl: {}, sd: {} } }), all: () => [] },
      'D1 Extract': ext(r45606.cr1), 'C1B Extract': ext(r45606.gr1), 'D2B Extract': ext(r45606.cr2), 'C2B Extract': ext(r45606.gr2), 'D3B Extract': ext(r45606.cr3), 'C3B Extract': ext(r45606.dr3),
      'D3 Extract': ext(r45606.cr3), 'D4 Extract': ext(r45606.cr4),
      'D3 Build': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, call: { fam: 'openai', model: 'openai/gpt-5', body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } } } }), all: () => [] },
      'D4 Build': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, call: { fam: 'openai', model: 'openai/gpt-5', body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } } } }), all: () => [] },
    };
    const $ = n => mp[n] || { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    return (await vm.runInNewContext(`(async function(){\n${js}\n})()`, { $, console, setTimeout, $execution: { customData: { set: () => {} } } }))[0].json;
  };

  // Run async VM checks synchronously via helper runner registered below
  global.__rev46AsyncTests = global.__rev46AsyncTests || [];
  global.__rev46AsyncTests.push(async () => {
    const iwgOrc = await execStubNode(candWf, 'Init with Guards', 'oracle', 'plain');
    const iwgPlnC = await execStubNode(candWf, 'Init with Guards', 'plain', 'plain');
    const iwgPlnB = await execStubNode(baseWf, 'Init with Guards', 'plain', 'plain');
    check('S5-1: Init with Guards injects Repair 1a/2a/3a into Oracle dsys while keeping Plain defender/challenger byte-identical and Plain csys untouched',
      iwgOrc.dsys.includes('Genesis 24:15 and Genesis 24:45') &&
      iwgOrc.dsys.includes('Matthew 1:18, Matthew 1:24 and Matthew 1:25 together') &&
      iwgOrc.dsys.includes('Romans 1:3') &&
      !iwgOrc.csys.includes('Genesis 24:15 and Genesis 24:45') &&
      iwgPlnC.dsys === iwgPlnB.dsys && iwgPlnC.csys === iwgPlnB.csys,
      `diff_orc=${iwgOrc.dsys.length - iwgPlnB.dsys.length}`);

    const d3Orc = await execStubNode(candWf, 'D3 Build', 'oracle', 'plain');
    const d3BaseOrc = await execStubNode(baseWf, 'D3 Build', 'oracle', 'plain');
    const d3PlnC = await execStubNode(candWf, 'D3 Build', 'plain', 'oracle');
    const d3PlnB = await execStubNode(baseWf, 'D3 Build', 'plain', 'oracle');
    const d3s = JSON.stringify(d3Orc.call.body);
    check('S5-2: D3 Build adds COMPLETE CONTRASTS AND SERVED WITNESSES (+297 chars) for Oracle only; Plain identical to baseline',
      (d3s.length - JSON.stringify(d3BaseOrc.call.body).length) === 297 &&
      d3s.includes('COMPLETE CONTRASTS AND SERVED WITNESSES') &&
      JSON.stringify(d3PlnC.call.body) === JSON.stringify(d3PlnB.call.body));

    const d4Orc = await execStubNode(candWf, 'D4 Build', 'oracle', 'plain');
    const d4BaseOrc = await execStubNode(baseWf, 'D4 Build', 'oracle', 'plain');
    const d4PlnC = await execStubNode(candWf, 'D4 Build', 'plain', 'oracle');
    const d4PlnB = await execStubNode(baseWf, 'D4 Build', 'plain', 'oracle');
    const d4sys = JSON.stringify(d4Orc.call.body);
    check('S5-3: D4 Build adds CLOSE COMPLETENESS items (1)-(2) with F2 item (3) removed, zero rubric tokens, and Plain identical to baseline',
      d4sys.includes('CLOSE COMPLETENESS AND DISCIPLINE') &&
      d4sys.includes('(1) Answer every challenger Round 3 link rebuttal') &&
      d4sys.includes('(2) Keep all linked sequence or context verses together') &&
      !d4sys.includes('(3) Never open a closing answer') &&
      !d4sys.includes('(row datum only; the opposing inference is declined)') &&
      (d4sys.length - JSON.stringify(d4BaseOrc.call.body).length) > 400 &&
      !/\b(?:C4P\.GRADE|OGR\b)/i.test(d4sys) &&
      JSON.stringify(d4PlnC.call.body) === JSON.stringify(d4PlnB.call.body));
  });

  // SHEET.req & SHEET.plan + Extract MAP verification
  const c2bSrc = rebuild(candParts.lines, candParts.map['O423 C2B Extract']);
  const c3bSrc = rebuild(candParts.lines, candParts.map['O423 C3B Extract']);
  const d3bSrc = rebuild(candParts.lines, candParts.map['O423 D3B Extract']);
  const shEnd = c2bSrc.indexOf('})();', c2bSrc.indexOf('return {req,url,plan')) + 5;
  const shSrc = c2bSrc.slice(c2bSrc.indexOf('const SHEET='), shEnd);
  const { REFP } = vm.runInNewContext(rebuild(candParts.lines, candParts.map['PRESS LAYERS']) + '\n({ REFP, PLY });', {});
  const SHEET = vm.runInNewContext(shSrc + '\nSHEET;', { REFP });
  const o24 = SHEET.plan(['', 'Genesis 24:43 pressed'], { oracle: true });
  const o16 = SHEET.plan(['Genesis 24:16 pressed'], { oracle: true });
  const pDefault = SHEET.plan(['', 'Genesis 24:43 pressed']);
  const pFalse = SHEET.plan(['', 'Genesis 24:43 pressed'], { oracle: false });
  check('S5-4: SHEET.plan Oracle-only Gen 24 rule appends Gen 24:15, 24:45, 24:67 for Oracle only',
    ['Genesis 24:15', 'Genesis 24:45', 'Genesis 24:67'].every(v => o24.sheet_req.includes(v) && o16.sheet_req.includes(v)) &&
    !pDefault.sheet_req.includes('Genesis 24:15') && !pFalse.sheet_req.includes('Genesis 24:15'));
  check('S5-5: O423 C2B Extract & C3B Extract pass {oracle: ...} while O423 D3B Extract does not',
    c2bSrc.includes("{oracle:(($('Init Seats').first().json.defender||{}).profile==='oracle')}") &&
    c3bSrc.includes("{oracle:(($('Init Seats').first().json.defender||{}).profile==='oracle')}") &&
    !d3bSrc.includes("oracle:(($('Init Seats')"));
}

// ============================================================================
// SUITE 6: WALL-14431-PRESS-LAYERS (Repair 1b, 2c, 3c, HEAD)
// ============================================================================
console.log('=== Suite 6: WALL-14431-PRESS-LAYERS (PRESSL R3, PLY HEAD & checkReq) ===');
{
  const r4 = readFixJson('run45606_rounds_subset.json');
  const prBase = vm.runInNewContext(rebuild(baseParts.lines, baseParts.map['PRESS LIST']) + '\nPRESSL;', {});
  const prCand = vm.runInNewContext(rebuild(candParts.lines, candParts.map['PRESS LIST']) + '\nPRESSL;', {});
  const baseOpen = prBase.open([r4.gr1, r4.gr2, r4.dr3], r4.cr4);
  const candOpenR3 = prCand.openWithR3([r4.gr1, r4.gr2, r4.dr3], r4.cr4, r4.cr3);
  check('S6-1: PRESSL.openWithR3 on Run 45606 recovers Matthew 1:23, Isaiah 7:14, Genesis 24:16, Genesis 24:43 and excludes CR3-only presses',
    ['Matthew 1:23', 'Isaiah 7:14', 'Genesis 24:43'].some(v => !baseOpen.includes(v)) &&
    ['Matthew 1:23', 'Isaiah 7:14', 'Genesis 24:16', 'Genesis 24:43'].every(v => candOpenR3.includes(v)) &&
    ['Psalms 2:7', 'Acts 13:33', 'Hebrews 5:5', 'Mark 3:20', '1 Corinthians 14:26'].every(v => !candOpenR3.includes(v)),
    JSON.stringify({ baseOpenLen: baseOpen.length, candOpenR3Len: candOpenR3.length }));

  check('S6-2: PRESSL.answered accepts "ANSWER: In Matthew 1:18 ..." & r3Replies accepts "**The footing**"',
    prCand.answered('ANSWER: In Matthew 1:18 -- D6 -- prose').includes('Matthew 1:18') &&
    prCand.r3Replies('**The footing**\n[L1] Genesis 24:43 damsel\n', '').includes('Genesis 24:43'));

  const { PLY } = vm.runInNewContext(rebuild(candParts.lines, candParts.map['PRESS LAYERS']) + '\n({ REFP, PLY });', {});
  const blks = PLY.blocks(r4.cr4);
  const l134Blk = blks.find(b => b.ref === 'John 3:6');
  const d3Spec = [{ rule: '3c', heads: ['Matthew 1:18', 'Matthew 1:20', 'John 3:6'], req: ['Romans 1:3'], label: '3c' }];
  const d4Spec = [{ rule: '2c', heads: ['Matthew 1:18', 'Matthew 1:25'], req: ['Matthew 1:18', 'Matthew 1:24', 'Matthew 1:25'], label: '2c' }, { rule: '3c', heads: ['Matthew 1:18', 'Matthew 1:20', 'John 3:6'], req: ['Romans 1:3'], label: '3c' }];
  const reqCr4 = PLY.checkReq(r4.cr4, d4Spec);
  const reqCr3 = PLY.checkReq(r4.cr3, d3Spec);
  check('S6-3: PLY.HEAD & PLY.blocks stop before closing GAPS; PLY.checkReq lists all 45606 2c/3c fires (CR4 Matt 1:18/1:25, CR3 John 3:6/Matt 1:20/Matt 1:18) while passing CR4 L134 John 3:6',
    blks.some(b => /ANSWER:\s*In Matthew 1:18/i.test(b.lines[0])) &&
    l134Blk && !l134Blk.lines.some(l => /CHALLENGER.?S UNSUPPORTED/i.test(l)) &&
    reqCr4.filter(x => x.rule === '2c' && x.ref === 'Matthew 1:18').length === 3 &&
    reqCr4.filter(x => x.rule === '2c' && x.ref === 'Matthew 1:25').length === 1 &&
    reqCr4.filter(x => x.rule === '3c').length === 4 &&
    !reqCr4.some(x => x.ref === 'John 3:6') &&
    ['John 3:6', 'Matthew 1:20', 'Matthew 1:18'].every(v => reqCr3.some(x => x.rule === '3c' && x.ref === v)) &&
    reqCr3.length === 4,
    JSON.stringify({ cr4: reqCr4.map(x => [x.rule, x.ref]), cr3: reqCr3.map(x => [x.rule, x.ref]) }));

  global.__rev46AsyncTests.push(async () => {
    const runBuild = async (nm, rawRound, defProf, plyResend = false, roundOv = null) => {
      const js = getNodeCode(candWf, nm);
      const libCode = getNodeCode(candWf, 'Shared Library');
      const S = { run_token: 'ODV1-45606-gzgqo59w', defender: { profile: defProf, seat: 'claude' }, challenger: { profile: 'plain', seat: 'engine' }, ply_resend: plyResend, layb_resend: false };
      const ext = raw => ({ isExecuted: true, first: () => ({ json: { raw, body: { messages: [{ role: 'user', content: 'U' }] } } }) });
      const R = Object.assign({ CR1: r4.cr1, DR1: r4.gr1, CR2: r4.cr2, DR2: r4.gr2, CR3: r4.cr3, DR3: r4.dr3 }, roundOv || {});
      const mp = {
        'Shared Library': { params: { jsCode: libCode } },
        'Init Seats': { first: () => ({ json: S }) },
        'D1 Extract': ext(R.CR1), 'C1B Extract': ext(R.DR1), 'D2B Extract': ext(R.CR2), 'C2B Extract': ext(R.DR2), 'D3B Extract': ext(R.CR3), 'C3B Extract': ext(R.DR3),
        'D3 Extract': ext(rawRound), 'D4 Extract': ext(rawRound),
        'D3 Build': { first: () => ({ json: { run_token: S.run_token, call: { fam: 'openai', model: 'openai/gpt-5', body: { messages: [{ role: 'user', content: 'P' }] } } } }) },
        'D4 Build': { first: () => ({ json: { run_token: S.run_token, call: { fam: 'openai', model: 'openai/gpt-5', body: { messages: [{ role: 'user', content: 'P' }] } } } }) },
      };
      const $ = n => mp[n] || { isExecuted: false, first: () => ({ json: {} }) };
      return (await vm.runInNewContext(`(async function(){\n${js}\n})()`, { $, console, $execution: { customData: { set: () => {} } } }))[0].json;
    };
    const d4bOrc = await runBuild('D4B Build', r4.cr4, 'oracle', false);
    const d4bPln = await runBuild('D4B Build', r4.cr4, 'plain', false);
    const d4bListOnly = await runBuild(
      'D4B Build',
      'ANSWER: Matthew 1:18\n[L1] Now the birth of Jesus Christ was on this wise.\n[L4] Claim missing 1:24, 1:25 and Romans 1:3.\nANSWER: Matthew 1:23\n[L1] Behold, a virgin shall be with child.\n[L4] Answered in full.',
      'oracle',
      false,
      { DR1: '', DR2: 'PRESSED WITH: Matthew 1:23 "Behold, a virgin"', DR3: '', CR3: '' }
    );
    const d3bOrc45606 = await runBuild('D3B Build', r4.cr3, 'oracle', false);
    const d3bOrc = await runBuild('D3B Build', 'ANSWER: Matthew 1:20\n[L1] Matthew 1:20 text\n[L4] Claim without Romans.', 'oracle', false);
    const d3bPass = await runBuild('D3B Build', 'ANSWER: Matthew 1:20\n[L1] Matthew 1:20\n[L3] Romans 1:3 made of the seed of David\n[L4] Complete two-sided claim.', 'oracle', false);
    const d3bPln = await runBuild('D3B Build', r4.cr3, 'plain', false);
    check('S6-4: D4B Build (ply_resend=false) re-sends Oracle ONLY for Repair 1b (__un non-empty), omits noteReq, emits req_list (2c+3c), and passes Plain',
      d4bOrc.resend === true &&
      d4bOrc.note.includes('PRESSED VERSES WITH NO ANSWER LINE') &&
      !d4bOrc.note.includes('ANSWER BLOCKS MISSING REQUIRED VERSES') &&
      d4bOrc.req_list_count === d4bOrc.req_list.length &&
      d4bOrc.req_list.some(x => x.rule === '2c') &&
      d4bOrc.req_list.some(x => x.rule === '3c') &&
      ['Matthew 1:23', 'Isaiah 7:14', 'Genesis 24:16', 'Genesis 24:43'].every(v => d4bOrc.press_open.includes(v)) &&
      d4bPln.resend === false && d4bPln.req_list_count === 0,
      JSON.stringify({ resend: d4bOrc.resend, req_list_count: d4bOrc.req_list_count, plnResend: d4bPln.resend }));
    check('S6-5: D3B Build (ply_resend=false) emits 3c req_list on 45606 CR3 & synthetic Matt 1:20 with resend=false, and clears req_list when [L3] Romans 1:3 present or Plain',
      d3bOrc45606.resend === false && d3bOrc45606.req_list_count === 4 &&
      d3bOrc.resend === false && d3bOrc.req_list_count === 1 &&
      d3bOrc.req_list.some(x => x.rule === '3c' && x.ref === 'Matthew 1:20') &&
      d3bPass.resend === false && d3bPass.req_list_count === 0 &&
      d3bPln.resend === false && d3bPln.req_list_count === 0,
      JSON.stringify({ r45606_cnt: d3bOrc45606.req_list_count, orc_cnt: d3bOrc.req_list_count, pass_cnt: d3bPass.req_list_count }));
    check('S6-6: D4B Build (ply_resend=false) emits 2c+3c req_list cleanly with resend=false when Repair 1b __un is empty',
      d4bListOnly.resend === false &&
      Array.isArray(d4bListOnly.press_open) && d4bListOnly.press_open.length === 0 &&
      d4bListOnly.req_list_count === 2 &&
      d4bListOnly.req_list.some(x => x.rule === '2c' && x.ref === 'Matthew 1:18') &&
      d4bListOnly.req_list.some(x => x.rule === '3c' && x.ref === 'Matthew 1:18'),
      JSON.stringify({ resend: d4bListOnly.resend, press_open: d4bListOnly.press_open, req_list_count: d4bListOnly.req_list_count, why: d4bListOnly.why }));
  });
}

// ============================================================================
// SUITE 7: WALL-14431-KSU-FCR3 (Repair 2b K-SU LIVE, K-SU-AC, Attribution, K-FCR3)
// ============================================================================
console.log('=== Suite 7: WALL-14431-KSU-FCR3 (K-SU LIVE, K-SU-AC, Attribution, Item 3b K-FCR3) ===');
{
  const enfMod = { exports: {} };
  const l701 = candParts.lines[701];
  const mlsCureSrc = l701.slice(l701.indexOf('function mlsCure'), l701.indexOf('function rudCure'));
  const l652 = candParts.lines[652];
  const krulSuSrcCode = l652.slice(0, l652.indexOf('function krulCure'));
  const enfSrc = candParts.lines.slice(513, 518).join('\n') + '\n' +
    'function cureUnwrap(s){return String(s||"");}\n' +
    mlsCureSrc + '\n' + krulSuSrcCode;
  vm.runInNewContext(enfSrc + '\nmodule.exports = { ENF_STATUS, enfStatus, enfLive, enfSilent, mlsCure, krulSuSrc };', { module: enfMod, exports: enfMod.exports });
  const E = enfMod.exports;

  check('S7-1: ENF_STATUS & enfLive/enfSilent split (K-SU LIVE; K-SU-AC & K-FCR3 TRIAL excluded from enfSilent)',
    E.enfStatus('K-SU') === 'LIVE' && E.enfLive({ rule: 'K-SU' }) === true &&
    E.enfStatus('K-SU-AC') === 'TRIAL' && E.enfLive({ rule: 'K-SU-AC' }) === false &&
    E.enfStatus('K-FCR3') === 'TRIAL' && E.enfLive({ rule: 'K-FCR3' }) === false &&
    !E.enfSilent({ rule: 'K-SU', silent: true }) &&
    !E.enfSilent({ rule: 'K-SU-AC', silent: true }) &&
    !E.enfSilent({ rule: 'K-FCR3', silent: true }));

  check('S7-2: Cure lines LIB[849, 1044, 1046, 1047, 1049, 1212, 1311, 3314] handle K-SU-AC & K-FCR3',
    [849, 1046, 1047, 1049, 3314].every(i => candParts.lines[i].includes('K-SU-AC')) &&
    [849, 1212, 1311, 3314].every(i => candParts.lines[i].includes('K-FCR3')) &&
    [1044, 1046].every(i => candParts.lines[i].includes('(?:-[A-Z0-9]+)*')));

  check('S7-3: mlsCure & krulSuSrc accept K-SU LIVE, K-SU-AC TRIAL, K-FCR3 RESTATED/NOT HELD, and both attribution formats',
    /^LIVE rule \(K-SU\)/.test(E.mlsCure({ rule: 'K-SU', pair: 'D6 vs C6', ref: 'Matthew 1:24-25', oref: ['Matthew 1:24'], otext: ['Then Joseph being raised'] }, 'RESPONSE: D6 vs C6 | bad').why) &&
    /^retracted:/.test(E.mlsCure({ rule: 'K-SU', pair: 'D6 vs C6', ref: 'Matthew 1:24-25' }, 'RESPONSE: K-SU D6 vs C6 | RETRACTED').why) &&
    /^TRIAL rule \(recorded and answered/.test(E.mlsCure({ rule: 'K-SU-AC', pair: 'ANSWER CHECK', ref: 'Luke 1:32-33', oref: ['Luke 1:33'], otext: ['And he shall reign over the house of Jacob'] }, 'bad').why) &&
    /^TRIAL rule \(K-SU-AC, list only\)/.test(E.mlsCure({ rule: 'K-SU-AC', pair: 'ANSWER CHECK', ref: 'Luke 1:32-33', oref: ['Luke 1:33'], otext: ['And he shall reign over the house of Jacob'] }, 'ANSWER CHECK | And he shall reign over the house of Jacob for ever').why) &&
    E.mlsCure({ rule: 'K-FCR3', pair: 'D5 vs C2' }, 'RESTATED: D5 vs C2 | BROKEN').st === 'CURED' &&
    E.mlsCure({ rule: 'K-FCR3', pair: 'D5 vs C2' }, 'RESPONSE: K-FCR3 D5 vs C2 | NOT HELD -- reason').st === 'CURED' &&
    E.mlsCure({ rule: 'K-FCR3', pair: 'D5 vs C2' }, 'RESPONSE: nope').st === 'UNCURED' &&
    E.krulSuSrc([{ rule: 'K-SU', line: 'The sentence, Luke 1:32-33, reads "He shall be great". Read with its full sentence in the KJV. Grade it.' }]).includes('He shall be great'));

  const loadMls = (parts) => {
    const pp = rebuild(parts.lines, parts.map['Panel Payloads']);
    const rlStart = pp.indexOf('const __RL='), kfEnd = pp.indexOf('const KF_GROUND=');
    const i1 = pp.indexOf('function kkjvRows'), e3 = pp.indexOf('function kagRow');
    const m = { exports: {} };
    vm.runInNewContext('function wnOff390(s){return s;}\n' + pp.slice(rlStart, kfEnd) + '\n' + pp.slice(i1, e3) + '\nmodule.exports={mlsLines2024};', { module: m, exports: m.exports });
    return m.exports;
  };
  const mlsBase = loadMls(baseParts);
  const mlsCand = loadMls(candParts);

  const ksu562 = readFixJson('replay_ksu_562.json');
  const ksuCounts = { which: 0, col: 0, ac: 0, res: 0, key: 0, live: 0, trial: 0 };
  for (const row of ksu562) {
    const it = String(row.item || '');
    const isDec = /^SENTENCE WHICH HOLDS$/i.test(it) || /^SENTENCE D\d+\s+vs\s+C\d+$/i.test(it);
    if (isDec) ksuCounts.live++; else ksuCounts.trial++;
    if (/WHICH HOLDS/i.test(it)) ksuCounts.which++;
    else if (/ANSWER CHECK/i.test(it)) ksuCounts.ac++;
    else if (/RESULT/i.test(it)) ksuCounts.res++;
    else if (/KEYSTONE/i.test(it)) ksuCounts.key++;
    else if (/D\d+\s+vs\s+C\d+/i.test(it)) ksuCounts.col++;
  }
  check('S7-4: 562-row historical K-SU replay matches 212 K-SU LIVE (WHICH HOLDS=118 + COLLISION=94) and 350 K-SU-AC TRIAL (AC=327, RESULT=13, KEYSTONE=10)',
    ksu562.length === 562 && ksuCounts.live === 212 && ksuCounts.trial === 350 &&
    ksuCounts.which === 118 && ksuCounts.col === 94 && ksuCounts.ac === 327 && ksuCounts.res === 13 && ksuCounts.key === 10,
    JSON.stringify(ksuCounts));

  // Attribution hardening: ODV1-43103 id=54899 (Luke 1:32-35 in CR1 without 1:33 quote)
  const ksu3 = readFixJson('replay_ksu_rounds_3runs.json');
  const kvs = readFixJson('replay_ksu_verses.json').concat(readFixJson('run45606_ecw_cases.json').cited_verses);
  const r43103 = ksu3['ODV1-43103-gkg7el4e'];
  const R43103 = { CR1: r43103.defender_r1, CR2: r43103.defender_r2, CR3: r43103.defender_r3, CR4: r43103.defender_r4, DR1: r43103.challenger_r1, DR2: r43103.challenger_r2, DR3: r43103.challenger_r3, DR4: r43103.challenger_r4 };
  const j54899 = 'D4 vs C4: DEFENDER LINK BROKEN -- [L1] Luke 1:32 read alone, answer [CR1].';
  const b54899 = mlsBase.mlsLines2024(j54899, R43103, kvs).items[0];
  const c54899 = mlsCand.mlsLines2024(j54899, R43103, kvs).items[0];
  check('S7-5(43103/54899): Attribution hardening removes false [CR1] on Luke 1:32-33 ("Read with its full sentence in the KJV.") while preserving valid [CR2] companion attribution',
    b54899.around === 'CR1' && /The answer \[CR1\]/.test(b54899.line) &&
    c54899.rule === 'K-SU' && c54899.around === null && /Read with its full sentence in the KJV\./.test(c54899.line) &&
    mlsCand.mlsLines2024('WHICH HOLDS: Luke 1:32 alone.', { CR2: 'Luke 1:33 And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end.' }, kvs).items[0].around === 'CR2',
    JSON.stringify({ baseAround: b54899.around, candAround: c54899.around, candLine: c54899.line }));

  // Run 45606 Item 3b (K-FCR3) & K-SU vs K-SU-AC replay across 1338, 1339, 1340
  const r45606 = readFixJson('run45606_rounds_subset.json');
  const R45606 = { CR1: r45606.cr1, CR2: r45606.cr2, CR3: r45606.cr3, CR4: r45606.cr4, DR1: r45606.gr1, DR2: r45606.gr2, DR3: r45606.dr3, DR4: r45606.dr4 };
  const out1338 = mlsCand.mlsLines2024(readFixTxt('run45606_j1338_qwen4max.txt'), R45606, kvs);
  const out1339 = mlsCand.mlsLines2024(readFixTxt('run45606_j1339_sol.txt'), R45606, kvs);
  const out1340 = mlsCand.mlsLines2024(readFixTxt('run45606_j1340_grok.txt'), R45606, kvs);
  const out1338NoR4 = mlsCand.mlsLines2024(readFixTxt('run45606_j1338_qwen4max.txt'), { ...R45606, CR4: 'ANSWER: Matthew 1:1 -- D6 -- nothing here for D5 John 3:6' }, kvs);
  check('S7-6: Run 45606 1338/1339/1340 emits K-FCR3 on 1338 D5 vs C2 (John 3:6) and splits K-SU (LIVE) vs K-SU-AC (TRIAL); negative control suppresses K-FCR3 when CR4 lacks ANSWER',
    out1338.items.filter(x => x.rule === 'K-FCR3').length === 1 &&
    out1338.items.find(x => x.rule === 'K-FCR3').pair === 'D5 vs C2' &&
    out1338.items.filter(x => x.rule === 'K-SU').length === 1 &&
    out1338.items.filter(x => x.rule === 'K-SU-AC').length === 5 &&
    out1339.items.filter(x => x.rule === 'K-SU').length === 0 &&
    out1339.items.filter(x => x.rule === 'K-SU-AC').length === 6 &&
    out1340.items.filter(x => x.rule === 'K-SU').length === 1 &&
    out1340.items.filter(x => x.rule === 'K-SU-AC').length === 5 &&
    out1338NoR4.items.filter(x => x.rule === 'K-FCR3').length === 0);

  // S7-7 (DEFECT-R46-1): Co-occurring LIVE K-SU (link='SENTENCE D5 vs C2', pair='D5 vs C2') + TRIAL K-FCR3/K-ML/K-GLS preserves retraction in __mlsT & wd, and sets K-GLS __ap=true
  const coItems = [
    { rule: 'K-SU', link: 'SENTENCE D5 vs C2', pair: 'D5 vs C2', line: 'SENTENCE D5 vs C2' },
    { rule: 'K-FCR3', link: 'FORCED R3 D5 vs C2', pair: 'D5 vs C2', line: 'FORCED D5 vs C2' },
    { rule: 'K-ML', link: 'MEANS LAYER D5 vs C2', pair: 'D5 vs C2', line: 'MEANS D5 vs C2' },
  ];
  const trialOnlyItems = [
    { rule: 'K-SU-AC', link: 'SENTENCE ANSWER CHECK', pair: 'ANSWER CHECK', line: 'AC' },
    { rule: 'K-FCR3', link: 'FORCED R3 D5 vs C2', pair: 'D5 vs C2', line: 'FORCED D5 vs C2' },
  ];
  const l1311 = candParts.lines[1311];
  const l1212 = candParts.lines[1212];
  const apExpr = l1212.slice(l1212.indexOf('const __ap='), l1212.indexOf(';return res(', l1212.indexOf('const __ap=')) + 1);
  const runDef1 = (itemsArg) => vm.runInNewContext(
    `const U=s=>String(s==null?'':s).toUpperCase();
     const cureReasoned=()=>new Set(['D5 VS C2']);
     const v=[]; const o={result:['UNDERDETERMINED'],withdrawn:[{link:'D5 vs C2',line:'RETRACTED: K-SU D5 vs C2 | withdrawn'}]};
     const items=itemsArg;
     ${l1311}
     const x={rule:'K-GLS',link:'D5 vs C2'};
     ${apExpr}
     ({ __mlsT_d5: __mlsT('D5 vs C2'), wd_len: wd.length, kgls_ap: __ap });`,
    { itemsArg }
  );
  const rCo = runDef1(coItems);
  const rTrialOnly = runDef1(trialOnlyItems);
  check('S7-7 (DEFECT-R46-1): Co-occurring LIVE K-SU + TRIAL K-FCR3/K-ML on D5 vs C2 keeps RETRACTED in __mlsT/wd and sets K-GLS __ap=true, while TRIAL-only stays blocked',
    rCo.__mlsT_d5 === false && rCo.wd_len === 1 && rCo.kgls_ap === true &&
    rTrialOnly.__mlsT_d5 === true && rTrialOnly.wd_len === 0 && rTrialOnly.kgls_ap === false,
    JSON.stringify({ rCo, rTrialOnly }));

  // S7-8 (DEFECT-R46-2): LIB[1044] xkCnt & LIB[1046] respOf ruleOk match hyphenated K-SU-AC cleanly without truncating to K-SU
  const r46RespSrc = candParts.lines.slice(1044, 1050).join('\n') + '\n';
  const ksuAcMod = vm.runInNewContext(
    `const U=s=>String(s==null?'':s).toUpperCase();
     const NZ=s=>U(s).replace(/[:|]+/g,' ').replace(/\\s+/g,' ').trim();
     const HAS=(L,k)=>!!k&&U(L).includes(U(k));
     const KWK=()=>null;
     const cureLabel=x=>x.rule+' '+x.link;
     const items=[{rule:'K-SU-AC',link:'SENTENCE ANSWER CHECK',ref:'Luke 1:32-33',oref:['Luke 1:33'],line:'[Luke 1:32] ... Luke 1:33 ...'}];
     let o={response:[{label:'RESPONSE: SENTENCE ANSWER CHECK',text:'generic'},{label:'RESPONSE: K-SU-AC SENTENCE ANSWER CHECK',text:'Luke 1:33 matched K-SU-AC'}],statement:[]};
     ${r46RespSrc}
     const cntGen=xkCnt(o.response[0]), cntKsuac=xkCnt(o.response[1]), matchedBoth=respOf(items[0]), ksuVsBoth=respOf({rule:'K-SU',link:'SENTENCE ANSWER CHECK',ref:'Luke 1:32-33'});
     o={response:[{label:'RESPONSE: K-SU-AC SENTENCE ANSWER CHECK',text:'Luke 1:33 matched K-SU-AC'}],statement:[]};
     ({ cnt_generic: cntGen, cnt_ksuac: cntKsuac, matched_text: matchedBoth, ksu_vs_both: ksuVsBoth, ksuac_only: respOf(items[0]), ruleOk_only_ksu: respOf({rule:'K-SU',link:'SENTENCE ANSWER CHECK',ref:'Luke 1:32-33'}) });`,
    {}
  );
  check('S7-8 (DEFECT-R46-2): xkCnt & respOf ruleOk match RESPONSE: K-SU-AC SENTENCE ANSWER CHECK without K-SU truncation',
    ksuAcMod.cnt_ksuac === 1 && ksuAcMod.matched_text === 'Luke 1:33 matched K-SU-AC' &&
    ksuAcMod.ksu_vs_both === 'generic' && ksuAcMod.ksuac_only === 'Luke 1:33 matched K-SU-AC' && ksuAcMod.ruleOk_only_ksu === null,
    JSON.stringify(ksuAcMod));
}

(async () => {
  for (const fn of (global.__rev46AsyncTests || [])) await fn();
  console.log(`\nSUMMARY: ${passed} PASSED, ${failed} FAILED (total assertions: ${passed + failed})`);
  process.exit(failed > 0 ? 1 : 0);
})();
