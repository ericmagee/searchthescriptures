#!/usr/bin/env node
/**
 * Comprehensive Self-Contained Verification Suite for REV47-BUGFIXES-OFFLINE-CANDIDATE.
 *
 * Strictly uses self-contained fixtures inside candidate/rev47_bugfixes/fixtures/
 * plus live_snapshots/* and candidate/rev47_bugfixes/* (ZERO untracked inputs/ or scratch/ refs).
 * Executes actual rebuilt source & node jsCode in Node.js vm for all 4 packages (Suites 0..4).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev46_readback.json');
const CHILD_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev47_bugfixes.json');
const REPORT_PATH = path.join(__dirname, 'wf_main_rev47_bugfixes.report.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev47_bugfixes.json');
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

// ============================================================================
// SUITE 0: Structural Integrity, Stacked ASK 445 Reversibility & Hygiene
// ============================================================================
console.log('=== Suite 0: Structural Integrity, Stacked ASK 445 Reversibility (5->0) & Hygiene ===');
{
  const bw = baseWf.workflow || baseWf;
  const cw = candWf.workflow || candWf;
  const expLibLines = [1753, 2391, 2508, 2929, 2941, 2981, 3909];
  const patchLibLines = Array.from(new Set(patchDoc.ops.filter(o => o.target === 'lib').map(o => o.lib_index))).sort((a, b) => a - b);

  check('S0-1: Node count == 508 and node order identical',
    bw.nodes.length === 508 && cw.nodes.length === 508 &&
    JSON.stringify(bw.nodes.map(n => n.name)) === JSON.stringify(cw.nodes.map(n => n.name)));
  check('S0-2: Connections 100% identical',
    JSON.stringify(bw.connections) === JSON.stringify(cw.connections));
  check('S0-3: Exact 7 LIB lines changed matching patch_rev47_bugfixes.json', (() => {
    const ch = [];
    for (let i = 0; i < baseParts.lines.length; i++) if (baseParts.lines[i] !== candParts.lines[i]) ch.push(i);
    return JSON.stringify(ch) === JSON.stringify(expLibLines) && JSON.stringify(ch) === JSON.stringify(patchLibLines);
  })());
  check('S0-4: LIB length stayed 3953 and sha16 matches manifest',
    candParts.lines.length === 3953 &&
    libSha16(candParts.lines) === manifest.candidate.lib_sha16 &&
    mapSha16(candParts.map, 'engine') === manifest.candidate.map_sha16_engine);

  const expChangedNodes = ['D3B Build', 'D4B Build', 'Init with Guards', 'Shared Library'];
  const changedNodes = cw.nodes.filter((n, i) => JSON.stringify(n) !== JSON.stringify(bw.nodes[i])).map(n => n.name).sort();
  check('S0-5: Exact 4 nodes changed',
    JSON.stringify(changedNodes) === JSON.stringify(expChangedNodes),
    JSON.stringify(changedNodes));

  // Compile all 82 rebuilt MAP entries + 3 changed stub_upgrade nodes in Node vm
  let compileErr = null;
  try {
    for (const k of Object.keys(candParts.map)) {
      const s = rebuild(candParts.lines, candParts.map[k]);
      new vm.Script(`(async function(){ ${s} })()`);
    }
    for (const nm of ['D3B Build', 'D4B Build', 'Init with Guards']) {
      new vm.Script(`(async function(){ ${getNodeCode(candWf, nm)} })()`);
    }
  } catch (e) {
    compileErr = String(e && e.message || e);
  }
  check('S0-6: All 82 MAP entries and all changed nodes compile cleanly', compileErr === null, compileErr || '');

  // Check Child workflow compatibility against Candidate Main Shared Library
  const chInner = childWf.workflow || childWf;
  let childErr = null;
  let childStubs = 0;
  try {
    for (const nd of chInner.nodes) {
      const js = nd.parameters && nd.parameters.jsCode;
      if (typeof js !== 'string' || !js.includes('/*LIB*/')) continue;
      if (js.includes("const __K='") || js.includes('const __K="')) {
        const km = js.match(/const __K\s*=\s*['"]([^'"]+)['"]/);
        if (km && candParts.map[km[1]]) {
          const rebuilt = rebuild(candParts.lines, candParts.map[km[1]]);
          if (rebuilt.length !== candParts.map[km[1]].n) throw new Error(`${nd.name} rebuild length mismatch`);
          childStubs++;
        }
      }
      new vm.Script(`(async function(){ ${js} })()`);
    }
  } catch (e) {
    childErr = String(e && e.message || e);
  }
  check('S0-7: Child workflow requires 0 edits and all stubs compile cleanly', childErr === null && childStubs > 0, `${childStubs} stubs; err=${childErr}`);

  // Prove single-step revert & ops + 4->3->2->1->0 stacked reverts match manifest canon_md5
  const baseMd5 = pyCanonMd5(baseWf, false);
  const candMd5 = pyCanonMd5(candWf, false);
  check('S0-8: Manifest base and candidate canon_md5 match',
    baseMd5 === manifest.base.canon_md5 && candMd5 === manifest.candidate.canon_md5,
    `base=${baseMd5} cand=${candMd5}`);

  const revAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_rev47_bugfixes.json'), 'utf8'));
  const opsAll = JSON.parse(fs.readFileSync(path.join(__dirname, 'ops_rev47_bugfixes.json'), 'utf8'));
  check('S0-9: Single-step revert & forward ops roundtrip exact canon_md5',
    pyCanonMd5(applyRevertDoc(candWf, revAll), false) === baseMd5 &&
    pyCanonMd5(applyRevertDoc(baseWf, opsAll), false) === candMd5);

  let cur = JSON.parse(JSON.stringify(candWf));
  let stackOk = manifest.ops_and_reverts.stacked_per_bug_reverts.length === 5;
  for (const step of manifest.ops_and_reverts.stacked_per_bug_reverts) {
    const doc = JSON.parse(fs.readFileSync(path.join(__dirname, step.revert_file), 'utf8'));
    cur = applyRevertDoc(cur, doc);
    if (pyCanonMd5(cur, false) !== step.canon_md5 || pyCanonMd5(cur, true) !== step.full_params_canon_md5) {
      stackOk = false;
      console.error('Stacked mismatch at', step.revert_file);
    }
  }
  check('S0-10: Stacked ASK 445 reverts 5->4->3->2->1->0 exact canon & full_params MD5s',
    stackOk && pyCanonMd5(cur, false) === baseMd5);

  // Hygiene & zero untracked inputs/ or scratch/ refs
  let hygOk = true;
  const hygFiles = ['patch_rev47_bugfixes.json', 'build_rev47_bugfixes.py', 'verify_rev47_bugfixes.js', 'README.md', 'manifest.json', 'wf_main_rev47_bugfixes.report.json'];
  for (const fn of hygFiles) {
    const buf = fs.readFileSync(path.join(__dirname, fn));
    const txt = buf.toString('utf8');
    if (buf.includes('\r\n') || txt.includes('\u2014') || txt.includes('\u2013')) hygOk = false;
    if (/c:\\\\?Users\\\\?[a-z]+/i.test(txt)) hygOk = false;
  }
  const vSrc = fs.readFileSync(__filename, 'utf8');
  const codeBody = vSrc.split('\n').slice(10).filter(l => !l.includes('untrackedRefCheck')).join('\n');
  const untrackedRefCheck = /['"`][^'"`\n]*(?:inputs|scratch)[/\\][^'"`\n]*['"`]/i.test(codeBody);
  check('S0-11: Static hygiene (em=0, en=0, crlf=0, 0 username leaks) & F2 self-contained fixtures',
    hygOk && !untrackedRefCheck && !reportDoc.base.includes(':') && !reportDoc.patch.includes(':'));
}

// ============================================================================
// SUITE 1: REV47-4A (BUG-45685-1: Bold Headers, Unread B7 Guard, VG, Gate Build)
// ============================================================================
console.log('=== Suite 1: REV47-4A (BUG-45685-1: Bold Premise Headers + Unread E-GATE B7 Guard) ===');
{
  const fix4a = readFixJson('run45685_b7_4a.json');
  const rp127 = readFixJson('replay_oracle_cr3_cr4_127.json');
  const R45 = fix4a.rounds;

  function loadGateSuite(wf) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    // Rebuild Judge Enforcer Build (has VG & B7) and Gate Build / Gate Record pieces
    const grSrc = rebuild(parts.lines, parts.map['Gate Record']);
    const b7Src = parts.lines.slice(2491, 2509).join('\n');
    const rudSrc = parts.lines[1753].slice(parts.lines[1753].indexOf('function rudRows2024'));
    const wnSrc = parts.lines.find(l => l.includes('function wnOff390')) || 'const wnOff390=s=>s;';
    const ctx = { $: () => ({ isExecuted: false }) };
    vm.runInNewContext(wnSrc + '\n' + b7Src + '\n' + rudSrc + '\nthis.B7=B7;this.rudRows2024=rudRows2024;', ctx);

    // Build VG entry tester from LIB[2979..2981]
    const vgSrc = parts.lines.slice(2979, 2982).join('\n');
    const loadVg = (R) => {
      const c = { R };
      vm.runInNewContext(vgSrc + '\nthis.entry=entry;this.LIST=LIST;', c);
      return c;
    };

    // Real Gate Build L1385..L1410 runner with mock SBB/BODIES/G
    const gbCode = rebuild(parts.lines, parts.map['Gate Build']);
    const gbSkipSnippetStart = gbCode.indexOf('BODIES.forEach((s,i)=>{');
    const gbSkipSnippetEnd = gbCode.indexOf("const k=SBB.findIndex(x=>x&&x.seat===seat);", gbSkipSnippetStart);
    return { B7: ctx.B7, rudRows2024: ctx.rudRows2024, loadVg, gbCode, grSrc };
  }

  const gBase = loadGateSuite(baseWf);
  const gCand = loadGateSuite(candWf);

  // 1a. Replay REAL Run 45685 sol (69412), qwen4max (69411), argon (69565)
  const r69412 = fix4a.b7_rows.find(r => r.id === 69412);
  const r69411 = fix4a.b7_rows.find(r => r.id === 69411);
  const r69565 = fix4a.b7_rows.find(r => r.id === 69565);

  const solSynT1 = r69412.flagged_line + '\n' + fix4a.ac_romans13_meets.sol.flagged_line;
  const scSolB = gBase.B7.scan(solSynT1, R45);
  const scSolC = gCand.B7.scan(solSynT1, R45);
  check('S1-1(69412): Run 45685 CR3 **5.** header missed by Base B7.scan (entry="") and read by Cand B7.scan (entry len=2205)',
    scSolB.length === 1 && scSolB[0].entry === '' && scSolC.length === 1 && scSolC[0].entry.length > 2000 && scSolC[0].entry.includes('Luke 3:23'));

  const dfSolB = gBase.B7.diff('', solSynT1, R45);
  const dfSolC = gCand.B7.diff('', solSynT1, R45);
  const solReplyWhy = String(r69412.cure_reason || '').replace(/^GATE KEEP -- /, '');
  const cureSolB = gBase.B7.cure(dfSolB[0], { ans: 'KEEP', why: solReplyWhy }, []);
  const cureSolC = gCand.B7.cure(dfSolC[0], { ans: 'KEEP', why: solReplyWhy }, []);
  check('S1-2(69412): sol GATE KEEP flips from UNCURED (MEANS quoted, no premise) in Base to CURED in Cand',
    cureSolB.status === 'UNCURED' && /MEANS quoted, no premise/.test(cureSolB.why) &&
    cureSolC.status === 'CURED' && /the judah descent is also carried/.test(cureSolC.why),
    `base=${JSON.stringify(cureSolB)} cand=${JSON.stringify(cureSolC)}`);

  for (const [seat, row] of [['qwen4max', r69411], ['argon', r69565]]) {
    const syn = row.flagged_line + '\n' + fix4a.ac_romans13_meets[seat].flagged_line;
    const db = gBase.B7.diff('', syn, R45);
    const dc = gCand.B7.diff('', syn, R45);
    check(`S1-3(${row.id} ${seat}): B7.diff recovers full b7.entry in Cand (empty in Base)`,
      db.length === 1 && db[0].b7.entry === '' && dc.length === 1 && dc[0].b7.entry.length > 500 && dc[0].live === true);
  }

  // 1b. Across all 127 rounds: check the 5 CR3 bold-header debates (0 -> 6 entries parsed)
  let boldFixedCount = 0;
  for (const d of rp127.debates) {
    if (!d.engine_r3) continue;
    const vb = gBase.loadVg({ CR3: d.engine_r3 });
    const vc = gCand.loadVg({ CR3: d.engine_r3 });
    const nb = [1, 2, 3, 4, 5, 6].filter(n => vb.entry('C', n) !== null).length;
    const nc = [1, 2, 3, 4, 5, 6].filter(n => vc.entry('C', n) !== null).length;
    if (nb === 0 && nc === 6) boldFixedCount++;
  }
  check('S1-4: Twin LIB[2981] VG entry(sd,n) parses 6/6 bold headers in all 5 bold-CR3 debates (Base=0)',
    boldFixedCount === 5, `boldFixedCount=${boldFixedCount}`);

  // 1c. Unread-entry E-GATE B7 guard: !c.entry -> live:false + RECORD-ONLY prefix
  const unreadCand = gCand.B7.diff('', solSynT1, { ...R45, CR3: '' });
  const unreadBase = gBase.B7.diff('', solSynT1, { ...R45, CR3: '' });
  check('S1-5: Unread-entry B7.diff sets live:false & RECORD-ONLY prefix in Cand (Base stayed live:true)',
    unreadBase.length === 1 && unreadBase[0].live === true &&
    unreadCand.length === 1 && unreadCand[0].live === false &&
    unreadCand[0].why.startsWith('RECORD-ONLY (premise entry not read; pkgEB7): ') &&
    !unreadCand[0].why.includes('RECORD-ONLY RECORD-ONLY'),
    JSON.stringify(unreadCand[0] && { live: unreadCand[0].live, why: unreadCand[0].why.slice(0, 80) }));

  // 1d. Execute REAL Gate Build node in vm with unread E-GATE B7 (CR3='') vs valid CR3 (69385 S1: 0 -> 1)
  const runRealGateBuild = async (wf, roundsObj) => {
    const js = getNodeCode(wf, 'Gate Build');
    const lib = getNodeCode(wf, 'Shared Library');
    const clLine1 = r69412.flagged_line.split('\n')[0];
    const acLine = r69412.flagged_line.split('\n')[1] || '';
    const preSbText = 'CHALLENGER CONCEDED LINKS: 0\n' + (acLine ? acLine + '\n' : '') + fix4a.ac_romans13_meets.sol.flagged_line;
    const sbItem = {
      seat: 'sol', sid: 'S1', rule: 'E-PREM',
      item: 'premise listed against the challenger 5',
      line: 'CHALLENGER CONCEDED LINKS: 0',
      ans: 'CHANGE', to: clLine1, why: 'Premise 5 lacks independent footing.',
    };
    const bodyObj = {
      payload: {
        judge_seat: 'sol',
        verdict_raw: JSON.stringify({
          verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0, challenger_conceded_links: 0,
          counted_premises_defender: [], counted_premises_challenger: [],
          reasoning: preSbText,
        }),
      },
    };
    const panelJdg = { seat: 'sol', fam: 'openai', api_model: 'gpt-test', body: { messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR3] ===\n' + roundsObj.CR3 + '\n\n=== [DR2] ===\n' + roundsObj.DR2 }] } };
    const mp = {
      'Shared Library': { params: { jsCode: lib } },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'T4A', assume_enforce: false } }) },
      'Panel Build': { isExecuted: true, first: () => ({ json: { run_token: 'T4A', judges: [panelJdg] } }) },
      'Reserve Build': { isExecuted: false },
      'QR Merge': { isExecuted: false },
      'Cited Verses': { isExecuted: false, all: () => [] },
      'L2 Words': { isExecuted: false, all: () => [] },
      'L2 Lexicon': { isExecuted: false, all: () => [] },
      'Send Back Record': { isExecuted: true, first: () => ({ json: { bodies: [JSON.stringify(bodyObj)], sb_items: [sbItem] } }) },
      'Send Back Build': { isExecuted: true, all: () => [{ json: { seat: 'sol', run_token: 'T4A', api_model: 'gpt-test', body: panelJdg.body, msg: 'M' } }] },
      'Send Back Call openrouter': { isExecuted: true, all: () => [{ json: { choices: [{ message: { content: 'SENDBACK: S1 || CHANGE TO: ' + clLine1 + ' || ok' } }] } }] },
      'Close Enforcer Record': { isExecuted: false },
      'Judge Contradiction Record': { isExecuted: false },
    };
    const $ = n => mp[n] || { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    return await vm.runInNewContext(`(async function(){\n${js}\n})()`, { $, $input: { first: () => ({ json: {} }), all: () => [] }, console, $execution: { customData: { set: () => {} } } });
  };
  global.__rev47AsyncTests = global.__rev47AsyncTests || [];
  global.__rev47AsyncTests.push(async () => {
    const gbUnreadB = await runRealGateBuild(baseWf, { ...R45, CR3: '' });
    const gbUnreadC = await runRealGateBuild(candWf, { ...R45, CR3: '' });
    const repB = gbUnreadB[0].json.gate_report && gbUnreadB[0].json.gate_report[0];
    const repC = gbUnreadC[0].json.gate_report && gbUnreadC[0].json.gate_report[0];
    check('S1-6: Gate Build node skips LLM gate call on unread-entry B7 only (Cand skips with rud_rec; Base emitted gate call)',
      gbUnreadB[0].json.gate_skip === false && !repB.not_sent &&
      gbUnreadC[0].json.gate_skip === true && repC.not_sent.includes('non-live') && repC.rud_rec && repC.rud_rec.items.length === 1,
      JSON.stringify({ skipB: gbUnreadB[0].json.gate_skip, skipC: gbUnreadC[0].json.gate_skip, repC }));

    const rudLogged = gCand.rudRows2024([repC]);
    check('S1-7: LIB[1753] rudRows2024 records non-live B7 as RECORD-ONLY (while preserving K-RUD ASK 356 label)',
      rudLogged.length === 1 && rudLogged[0].cure_reason.includes('only non-live / record-only gate items') &&
      gCand.rudRows2024([{ seat: 's', rud_rec: { items: [{ gid: 'G1', kind: 'RULE K-RUD', src: 'E-GATE RUD', why: 'w', lines: [] }] } }])[0].cure_reason.includes('ASK 356 rev 2'));

    const gbReadC = await runRealGateBuild(candWf, R45);
    check('S1-8: Gate Build node DOES send live:true B7 when CR3 **5.** entry IS read',
      gbReadC[0].json.gate_skip === false && gbReadC[0].json.items.some(x => x.src === 'E-GATE B7' && x.live === true && x.b7.entry.length > 500),
      JSON.stringify(gbReadC[0].json.items));
  });
}

// ============================================================================
// SUITE 2: REV47-BUG45685-3 (Send Back Build MAX=60 + Prio 5 + pkgGRT2 Reserve)
// ============================================================================
console.log('=== Suite 2: REV47-BUG45685-3 (Send Back Build MAX=60, Priority 5 E-ANS & pkgGRT2 Reserve) ===');
{
  const sbFix = readFixJson('run45685_qwen4max_sb3.json');
  const qLogged = sbFix.send_back_logged;
  const qRej = JSON.parse(sbFix.qwen4max_verdict_raw.split('\n[AUDIT')[0]);

  // Reconstruct the exact 95 items + companion + E-LAY TRIAL that fed Send Back Build for qwen4max:
  // Order doesn't even depend on log order once sorted by __sbPri, AND we preserve original relative order within prio:
  // In q_sb: [0]=69229 (companion), [1..29]=E-ANS not sent, [30..35]=E-L2G not sent, [36]=E-LAY TRIAL ASK 397 (skipped before sort),
  // [37..41]=E-PREM, [42..45]=E-COL, [46..48]=E-HOLD, [49..57]=E-LAY enforced, [58..96]=E-ANS sent.
  const qDis95 = qLogged.filter(r => r.id !== 69229 && r.id !== 69265).map(r => {
    const ec = sbFix.enforcer_check_disagree.find(e => e.rule === r.rule && e.item === r.item && e.flagged_line === r.flagged_line);
    const cr = ec ? ec.cure_reason : ('ENFORCER DISAGREE: ' + (r.cure_reason || '').replace(/^SEND-BACK [^|]*\|\s*ENFORCER:\s*/i, ''));
    const out = {
      seat: 'qwen4max',
      seat_role: 'alternate',
      rule: r.rule,
      item: r.item,
      flagged_line: r.flagged_line,
      response_line: r.response_line || r.flagged_line || '',
      cure_reason: cr,
    };
    if (r.rule === 'E-LAY') out.lay = { kind: 'ADVERSE', trial: false, label: r.item };
    if (r.rule === 'E-L2G') out.l2g = { pair: 'D5 vs C2', num: 'G4905', fault: 1 };
    return out;
  });

  function runSendBackSlice(wf, customDis, customSaid) {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    // Extract real __RL/ri5Rd2024/ri6Col2024 + LIB[2916] (why), LIB[2929] (__sbPri + slice + pkgGRT2), LIB[2941] (not_sent)
    const src = [
      ...parts.lines.slice(240, 329),
      parts.lines[338],
      parts.lines[2044],
      'const ECW = { item: () => null };',
      parts.lines[2916],
      'const MAX = 60;',
      'const not_sent = [];',
      parts.lines[2929],
      parts.lines[2941],
      'return { items, not_sent, list };',
    ].join('\n');
    const fn = new Function('$', 'said', 'seat', 'list', src);
    const mockDollar = n => ({ first: () => ({ json: { assume_enforce: false } }) });
    return fn(mockDollar, customSaid, 'qwen4max', customDis.slice());
  }

  const baseRes = runSendBackSlice(baseWf, qDis95, { qwen4max: qRej.reasoning });
  const candRes = runSendBackSlice(candWf, qDis95, { qwen4max: qRej.reasoning });

  const baseCompDropped = baseRes.not_sent.filter(x => x.rule === 'E-COL' && /companion/.test(x.item)).length;
  const baseL2gDropped = baseRes.not_sent.filter(x => x.rule === 'E-L2G').length;
  const candCompDropped = candRes.not_sent.filter(x => x.rule === 'E-COL' && /companion/.test(x.item)).length;
  const candL2gDropped = candRes.not_sent.filter(x => x.rule === 'E-L2G').length;
  const candAnsSent = candRes.items.filter(x => x.rule === 'E-ANS').length;
  const candAnsDropped = candRes.not_sent.filter(x => x.rule === 'E-ANS').length;
  const candHasComp = candRes.items.some(x => x.grt2 && x.item.includes('D5 vs C2'));

  check('S2-1(69229): Base Send Back drops 1 E-COL companion (D5 vs C2) + 6 E-L2G + 29 E-ANS (36 total not_sent)',
    baseRes.items.length === 60 && baseCompDropped === 1 && baseL2gDropped === 6 && baseRes.not_sent.length === 36,
    JSON.stringify({ sent: baseRes.items.length, ns: baseRes.not_sent.length, comp: baseCompDropped, l2g: baseL2gDropped }));

  check('S2-2(69229): Cand Send Back sends 60 items incl. D5 vs C2 companion + all 6 E-L2G + 3 diff-grade & 29 same-verdict E-ANS; drops 36 same-verdict E-ANS (0 companion, 0 E-L2G)',
    candRes.items.length === 60 && candHasComp && candCompDropped === 0 && candL2gDropped === 0 &&
    candAnsSent === 32 && candAnsDropped === 36 && candRes.not_sent.length === 36,
    JSON.stringify({ sent: candRes.items.length, hasComp: candHasComp, compD: candCompDropped, l2gD: candL2gDropped, ansSent: candAnsSent, ansDrop: candAnsDropped, ns: candRes.not_sent.length }));

  // Adversarial unit controls for __sbPri & companion stress limit
  const stressSaid = Array.from({ length: 5 }, (_, k) => `D${k + 1} vs C1 (John 1:1): DEFENDER LINK BROKEN`).join('\n');
  const stressDis = [
    // Special E-ANS (abs / ENFORCER NO ANSWER) & mismatch E-ANS stay prio 2; trailing/em-dash/bold same-verdict E-ANS demote to prio 5
    { seat: 'qwen4max', rule: 'E-ANS', item: 'same_trail', flagged_line: 'ANSWER CHECK: Luke 1:32 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- **MEETS** -- extra reason note', cure_reason: 'ENFORCER DISAGREE (right: MEETS): note' },
    { seat: 'qwen4max', rule: 'E-ANS', item: 'same_abs', flagged_line: 'ANSWER CHECK: Luke 1:33 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS', cure_reason: 'ENFORCER DISAGREE (right: MEETS): abs', abs: { raise: true } },
    { seat: 'qwen4max', rule: 'E-ANS', item: 'diff_grade', flagged_line: 'ANSWER CHECK: Luke 1:34 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES', cure_reason: 'ENFORCER DISAGREE (right: MEETS): diff' },
    { seat: 'qwen4max', rule: 'E-ANS', item: 'no_ans', flagged_line: 'ANSWER CHECK: Luke 1:35 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS', cure_reason: 'ENFORCER NO ANSWER (right: MEETS): no form' },
    // 56 prio-1 items (1 FORCED E-COL needing D5 vs C1 companion + 55 E-HOLD) + 3 prio-2 E-ANS + 1 prio-5 same_trail E-ANS = 60 total
    { seat: 'qwen4max', rule: 'E-COL', item: 'D5 vs C1 forced', flagged_line: 'FORCED: D5 vs C1 -- MEANS [DR2]: "a" -- ANSWER [CR3]: "b" -- FAILS: "c"', cure_reason: 'ENFORCER DISAGREE: forced' },
    ...Array.from({ length: 55 }, (_, k) => ({ seat: 'qwen4max', rule: 'E-HOLD', item: 'H' + k, flagged_line: 'D9 vs C9: STANDS', cure_reason: 'ENFORCER DISAGREE (right: BROKEN): x' })),
  ];
  const stressRes = runSendBackSlice(candWf, stressDis, { qwen4max: stressSaid });
  check('S2-3: Adversarial E-ANS controls (abs/no_ans/diff stay prio 2 -> sent before same_trail prio 5) & 60-cap shrinks k=59 to fit FORCED companion (not_sent has same_trail prio 5 + zero silent drops)',
    stressRes.items.length === 60 &&
    stressRes.items.some(x => x.grt2 && x.grt2.pair === 'D5 vs C1') &&
    stressRes.items.some(x => x.item === 'same_abs') &&
    stressRes.items.some(x => x.item === 'diff_grade') &&
    stressRes.items.some(x => x.item === 'no_ans') &&
    stressRes.not_sent.some(x => x.item === 'same_trail') &&
    stressRes.not_sent.length === 1,
    JSON.stringify({ sent: stressRes.items.length, ns: stressRes.not_sent.map(x => x.item) }));
}

// ============================================================================
// SUITES 3 & 4: REV47-4B & REV47-4C (Prompt, PLY.check4b, Narrowed 3c, D3B/D4B)
// ============================================================================
console.log('=== Suites 3 & 4: REV47-4B & REV47-4C (Init with Guards, PLY.check4b, Narrowed 3c, 127-Round Replay) ===');
{
  const rp127 = readFixJson('replay_oracle_cr3_cr4_127.json');
  const fix4a = readFixJson('run45685_b7_4a.json');

  const execStub = async (wf, nodeName, defProf, chProf, Rmap, customRc = []) => {
    const js = getNodeCode(wf, nodeName);
    const lib = getNodeCode(wf, 'Shared Library');
    const S = {
      run_token: 'ODV1-45685-1x7u8879', topic: 'Virgin birth',
      dpos: 'Jesus had no human biological father', cpos: 'Joseph begat Jesus',
      defender: { profile: defProf, seat: 'oracle', fam: 'anthropic', model: 'anthropic/claude-opus-4-6', tok: 4000 },
      challenger: { profile: chProf, seat: 'engine', fam: 'openai', model: 'openai/gpt-5', tok: 4000 },
      ply_resend: false, layb_resend: false, sd: {}, gl: {},
    };
    const R = { defender: S.defender, challenger: S.challenger, gl: {}, sd: {}, gt: 'DRIFT GUARDS TEST', tt: '' };
    const ext = raw => ({ isExecuted: typeof raw === 'string', first: () => ({ json: { raw, msg_id: 'm1' } }) });
    const mp = {
      'Shared Library': { params: { jsCode: lib } },
      'Init Seats': { isExecuted: true, first: () => ({ json: S }) },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: R }) },
      'Retrieve Held Conclusions': { all: () => customRc.map(r => ({ json: r })) },
      'D1 Extract': ext(Rmap.CR1), 'C1B Extract': ext(Rmap.DR1),
      'D2B Extract': ext(Rmap.CR2), 'C2B Extract': ext(Rmap.DR2),
      'D3B Extract': ext(Rmap.CR3), 'C3B Extract': ext(Rmap.DR3),
      'D3 Extract': ext(Rmap.CR3), 'D4 Extract': ext(Rmap.CR4),
      'D3 Build': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, call: { fam: 'anthropic', model: 'm', body: { messages: [] } } } }) },
      'D4 Build': { isExecuted: true, first: () => ({ json: { run_token: S.run_token, call: { fam: 'anthropic', model: 'm', body: { messages: [] } } } }) },
    };
    const $ = n => mp[n] || { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    return (await vm.runInNewContext(`(async function(){\n${js}\n})()`, { $, $input: { first: () => ({ json: {} }), all: () => [] }, console, setTimeout, $execution: { customData: { set: () => {} } } }))[0].json;
  };

  // Load PLY from base and cand PRESS LAYERS
  const loadPly = wf => {
    const parts = splitLib(getNodeCode(wf, 'Shared Library'));
    const code = rebuild(parts.lines, parts.map['PRESS LAYERS']);
    const c = {};
    vm.runInNewContext(code + '\nthis.PLY=PLY;this.REFP=REFP;', c);
    return c.PLY;
  };
  const plyBase = loadPly(baseWf);
  const plyCand = loadPly(candWf);

  // Full 127-round replay for 4c (Matt 1:18 3c narrowing + John 3:6) and 4b (4b-acts + 4b-1cor75)
  const m118WhenFn = b => b.ref !== 'Matthew 1:18' || (i => (
    /\b(?:of\s+the\s+Holy\s+Ghost|Holy\s+Ghost(?:'s)?\s+(?:as\b[^.\n]{0,30}\b(?:source|origin|cause)|origin|source|cause|agency|role|work|begetting)|ek\s+pneumatos|pneumatos\s+hagiou|G1537\b|sole\s+(?:origin|source|cause|begetter|parent|agent)|spirit\s+side|flesh\s+side|divine\s+(?:origin|begetting|paternity|conception)|(?:source|origin|cause)\s+(?:of|named|as)\s+(?:the\s+)?(?:conception|pregnancy|child|Holy\s+Ghost)|flesh\s+and\s+Spirit|Spirit\s+birth|flesh\s+birth)\b/i
      .test((i >= 0 ? b.lines.slice(i) : b.lines.slice(1)).join('\n').replace(/(?:before\s+they\s+came\s+together,?\s+)?(?:she\s+was\s+found\s+|found\s+)?with\s+child\s+of\s+(?:the\s+)?Holy\s+Ghost/gi, ' '))
  ))(b.lines.findIndex(l => /^[\s>*_-]*\[L4\]/i.test(l)));

  const rule3cBase = [{ rule: '3c', heads: ['Matthew 1:18', 'Matthew 1:20', 'John 3:6'], req: ['Romans 1:3'], label: '3c' }];
  const rule3cCand = [{ rule: '3c', heads: ['Matthew 1:18', 'Matthew 1:20', 'John 3:6'], req: ['Romans 1:3'], label: '3c', when: m118WhenFn }];

  let m118BaseFires = 0, m118CandFires = 0, j36CandFires = 0, s4bActs = 0, s4b1Cor = 0;
  for (const d of rp127.debates) {
    for (const [rk, raw] of [['CR3', d.engine_r3], ['CR4', d.defender_r4]]) {
      if (!raw) continue;
      m118BaseFires += plyBase.checkReq(raw, rule3cBase).filter(x => x.ref === 'Matthew 1:18').length;
      const fc = plyCand.checkReq(raw, rule3cCand);
      m118CandFires += fc.filter(x => x.ref === 'Matthew 1:18').length;
      j36CandFires += fc.filter(x => x.ref === 'John 3:6').length;
      const opp = [d.engine_r1, d.engine_r2, rk === 'CR4' ? d.challenger_r3 : null].filter(Boolean);
      const s4b = plyCand.check4b(raw, opp);
      s4bActs += s4b.filter(x => x.rule === '4b-acts').length;
      s4b1Cor += s4b.filter(x => x.rule === '4b-1cor75').length;
    }
  }
  check('S4-1: 127-round replay eliminates all 44 pure timing Matt 1:18 false fires (74 -> 30) while preserving John 3:6 (16)',
    rp127.rounds_count === 127 && m118BaseFires === 74 && m118CandFires === 30 && j36CandFires === 16,
    JSON.stringify({ rounds: rp127.rounds_count, m118BaseFires, m118CandFires, j36CandFires }));
  check('S3-1: 127-round replay PLY.check4b catches 109/109 missing Acts 11:12/21:22 and 5/5 unpressed 1 Cor 7:5 self-owns',
    s4bActs === 109 && s4b1Cor === 5, JSON.stringify({ s4bActs, s4b1Cor }));

  // Positive & negative unit controls for 4b & 4c
  const goodSynBlock = [
    'ANSWER: Matthew 1:18 -- D5 --',
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    '[L1] Matthew 1:24 "took unto him his wife:" Matthew 1:25 "And knew her not till"',
    '[L2] synerchomai (G4905) "to convene, depart in company with" [DR2]',
    '[L3] Acts 11:12 "these six brethren accompanied me" Acts 21:22 "the multitude must needs come together." Romans 1:3 "made of the seed of David"',
    '[L4] Before coming under one roof does not deny union; [DR2] "came together".',
  ].join('\n');
  check('S3-2: Positive 4b control citing Acts 11:12 + Acts 21:22 in [L3] without 1 Cor 7:5 yields 0 4b items',
    plyCand.check4b(goodSynBlock, ['no corinthians pressed']).length === 0);

  const l4OnlyActsBlock = [
    'ANSWER: Matthew 1:18 -- D5 --',
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    '[L2] synerchomai (G4905)',
    '[L4] Acts 11:12 and Acts 21:22 show accompanying; [L4] ends with 1 Corinthians 7:5.',
  ].join('\n');
  const fL4Only = plyCand.check4b(l4OnlyActsBlock, ['no corinthians']);
  check('S3-3: Negative 4b control (Acts 11:12/21:22 only in [L4] + unpressed 1 Cor 7:5) flags BOTH 4b-acts and 4b-1cor75; suppressed when opp pressed 1 Cor 7:5',
    fL4Only.some(x => x.rule === '4b-acts' && x.missing.length === 2) &&
    fL4Only.some(x => x.rule === '4b-1cor75') &&
    !plyCand.check4b(l4OnlyActsBlock, ['[DR2] 1 Corinthians 7:5 "come together again"']).some(x => x.rule === '4b-1cor75'));

  global.__rev47AsyncTests.push(async () => {
    const iwgOrcC = await execStub(candWf, 'Init with Guards', 'oracle', 'plain', fix4a.rounds);
    const iwgPlnC = await execStub(candWf, 'Init with Guards', 'plain', 'plain', fix4a.rounds);
    const iwgPlnB = await execStub(baseWf, 'Init with Guards', 'plain', 'plain', fix4a.rounds);
    check('S3-4: Init with Guards injects safeguarded 4b prompt (Acts 11:12, Acts 21:22, no 1 Cor 7:5) with ZERO Sight 1829 label into Oracle dsys',
      iwgOrcC.dsys.includes('Acts 11:12') && iwgOrcC.dsys.includes('Acts 21:22') &&
      iwgOrcC.dsys.includes('1 Corinthians 7:5') && !/sight\s*1829/i.test(iwgOrcC.dsys) && !/sight\s*1829/i.test(iwgOrcC.csys));
    check('S3-5: Plain seats remain 100% byte-identical between Base and Cand (Rulings 382/383)',
      iwgPlnC.dsys === iwgPlnB.dsys && iwgPlnC.csys === iwgPlnB.csys);

    // Run REAL D3B Build & D4B Build on Run 45685 CR3 & CR4
    const d3B = await execStub(baseWf, 'D3B Build', 'oracle', 'plain', fix4a.rounds);
    const d3C = await execStub(candWf, 'D3B Build', 'oracle', 'plain', fix4a.rounds);
    const d4C = await execStub(candWf, 'D4B Build', 'oracle', 'plain', fix4a.rounds);
    const d3Pln = await execStub(candWf, 'D3B Build', 'plain', 'plain', fix4a.rounds);
    const d4Pln = await execStub(candWf, 'D4B Build', 'plain', 'plain', fix4a.rounds);

    check('S4-2: Run 45685 D3B Build narrows 3c from [Matt 1:18, John 3:6] in Base to [John 3:6] in Cand, records 4b [4b-acts, 4b-1cor75], stays resend:false',
      d3B.req_list_count === 2 && d3C.req_list_count === 1 && d3C.req_list[0].ref === 'John 3:6' &&
      d3C.synerchomai_4b_count === 2 && d3C.synerchomai_4b.some(x => x.rule === '4b-acts') && d3C.synerchomai_4b.some(x => x.rule === '4b-1cor75') &&
      d3C.resend === false);

    check('S4-3: Run 45685 D4B Build still catches Matt 1:18 L4-only 3c + both 4b telemetry items',
      d4C.req_list.some(x => x.rule === '3c' && x.ref === 'Matthew 1:18') &&
      d4C.synerchomai_4b_count === 2 && d4C.synerchomai_4b.some(x => x.rule === '4b-acts') && d4C.synerchomai_4b.some(x => x.rule === '4b-1cor75'));

    check('S4-4: Plain seat D3B Build & D4B Build produce 0 req_list and 0 synerchomai_4b items',
      d3Pln.req_list_count === 0 && d3Pln.synerchomai_4b_count === 0 &&
      d4Pln.req_list_count === 0 && d4Pln.synerchomai_4b_count === 0);

    // ============================================================================
    // SUITE 5: REV47-WHOLE-SIGHT (Oracle-Only Whole-Sight Prompt & Revert)
    // ============================================================================
    console.log('=== Suite 5: REV47-WHOLE-SIGHT (Oracle-Only Whole-Sight Prompt & 5->4 Revert) ===');
    const wsHead = 'READ AND CONSUME EVERY SERVED SIGHT WHOLE.';
    check('S5-1: Oracle Init with Guards includes full Whole-Sight clauses & zero internal Sight NNN added labels',
      iwgOrcC.dsys.includes(wsHead) &&
      iwgOrcC.dsys.includes('Read every served sight completely from start to finish before composing Round 1 and Round 3, including its full verse list, word census, and exact lexicon wording') &&
      iwgOrcC.dsys.includes('never skim, skip, truncate, or paraphrase away a served sight\'s supporting verses or lexicon senses, and never substitute an unserved verse when a served sight already answers the pressed word') &&
      iwgOrcC.dsys.includes('"concise wins" applies strictly to avoiding cross-round repetition, never to skipping served sights or clipping lexicon glosses') &&
      !/\bSight\s+\d+\b|\bS-\d+\b/i.test(iwgOrcC.dsys.slice(iwgOrcC.dsys.indexOf(wsHead), iwgOrcC.dsys.indexOf(wsHead) + 600)) &&
      !iwgOrcC.csys.includes(wsHead));

    check('S5-2: Plain Defender & Plain Challenger remain 100% byte-identical and contain zero Whole-Sight prompt',
      iwgPlnC.dsys === iwgPlnB.dsys && iwgPlnC.csys === iwgPlnB.csys &&
      !iwgPlnC.dsys.includes(wsHead) && !iwgPlnC.csys.includes(wsHead));

    const mkTail = 'TAIL_MARKER_600_CHARS';
    const pad580 = 'A'.repeat(580) + ' ' + mkTail;
    const rcFix = [
      { id: 9901, kind: 'SIGHT', status: 'SIGHT/SERVED', layer: 'L1', passage_anchor: 'Matthew 1:18', link_note: 'SIGHT LINK: test', conclusion_text: pad580 },
      { id: 9902, kind: 'SIGHT', status: 'SIGHT/SERVED', layer: 'L1', passage_anchor: 'John 3:6', link_note: '', conclusion_text: pad580 },
    ];
    const rcOrc = await execStub(candWf, 'Init with Guards', 'oracle', 'plain', fix4a.rounds, rcFix);
    const rcPln = await execStub(candWf, 'Init with Guards', 'plain', 'plain', fix4a.rounds, rcFix);
    const iwgCode = getNodeCode(candWf, 'Init with Guards');
    check('S5-3: L22 slice(0,300) preserves SIGHT LINK whole & bounds unlinked S- at 300; Plain sees zero served rows or Whole-Sight text',
      iwgCode.includes("rcLab(x).indexOf('S-')===0&&!isW(x)?String(x.conclusion_text||'').slice(0,300):String(x.conclusion_text||'')") &&
      rcOrc.dsys.includes('S-9901 SIGHT LINK: test') && rcOrc.dsys.slice(rcOrc.dsys.indexOf('S-9901')).slice(0, 800).includes(mkTail) &&
      !rcOrc.dsys.slice(rcOrc.dsys.indexOf('S-9902')).slice(0, 400).includes(mkTail) &&
      !rcPln.dsys.includes('S-9901') && !rcPln.csys.includes('S-9901') && !rcPln.dsys.includes(wsHead));

    const revWsDoc = JSON.parse(fs.readFileSync(path.join(__dirname, 'revert_whole_sight.json'), 'utf8'));
    const wfAfterRevWs = applyRevertDoc(candWf, revWsDoc);
    const iwgStage4 = await execStub(wfAfterRevWs, 'Init with Guards', 'oracle', 'plain', fix4a.rounds);
    const d3Stage4 = await execStub(wfAfterRevWs, 'D3B Build', 'oracle', 'plain', fix4a.rounds);
    const s4Step = manifest.ops_and_reverts.stacked_per_bug_reverts.find(s => s.revert_file === 'revert_whole_sight.json');
    check('S5-4: revert_whole_sight.json reverts ONLY REV47-WHOLE-SIGHT (5->4), keeping 4a/BUG-45685-3/4b/4c intact at Stage 4 canon_md5',
      !!s4Step && pyCanonMd5(wfAfterRevWs, false) === s4Step.canon_md5 &&
      !iwgStage4.dsys.includes(wsHead) && iwgStage4.dsys.includes('Acts 11:12') &&
      d3Stage4.synerchomai_4b_count === 2 && d3Stage4.req_list_count === 1);
  });
}

(async () => {
  for (const fn of (global.__rev47AsyncTests || [])) {
    await fn();
  }
  console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
  process.exit(failed ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
