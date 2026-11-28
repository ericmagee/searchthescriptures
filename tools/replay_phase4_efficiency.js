#!/usr/bin/env node
'use strict';
// replay_phase4_efficiency.js — offline replay & verification of Package A (PHASE4-EFFICIENCY: 2A, 2B, 2C).
// Base: live_snapshots/wf_main_live_draft_90b28664.json + live_snapshots/wf_child_live_draft_90938225.json.
// Honors --out everywhere (including nested calls). Zero network, no n8n, no database writes.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const C = require('./libcore');
const { unpack } = require('./unpack_lib');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const P = {
  base: path.resolve(ROOT, arg('--base', 'live_snapshots/wf_main_live_draft_90b28664.json')),
  cand: path.resolve(ROOT, arg('--cand', 'candidate/wf_main_phase4_eff_candidate.json')),
  baseChild: path.resolve(ROOT, arg('--base-child', 'live_snapshots/wf_child_live_draft_90938225.json')),
  candChild: path.resolve(ROOT, arg('--cand-child', 'candidate/wf_child_phase4_eff_candidate.json')),
  revert: path.resolve(ROOT, arg('--revert', 'candidate/revert_phase4_efficiency.json')),
  patch: path.resolve(ROOT, arg('--patch', 'candidate/patch_phase4_efficiency.json')),
  out: path.resolve(ROOT, arg('--out', 'replay/phase4_eff_replay_report')),
};

const IN = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', p), 'utf8'));
const RUNS = ['ODV1-43103-gkg7el4e', 'ODV1-42528-dqwbcshc', 'ODV1-42373-tg0w4edj', 'ODV1-42071-uclot7fi', 'ODV1-41822-nnfywk74'];
const ROUNDS = IN('runs_5_rounds.json'), JUDG = IN('runs_5_judgments.json'), ELOG = IN('runs_5_enforcer_log.json');

const W = {
  base: C.loadWorkflow(fs.readFileSync(P.base, 'utf8')).wf,
  cand: C.loadWorkflow(fs.readFileSync(P.cand, 'utf8')).wf,
  baseChild: C.loadWorkflow(fs.readFileSync(P.baseChild, 'utf8')).wf,
  candChild: C.loadWorkflow(fs.readFileSync(P.candChild, 'utf8')).wf,
};
const LIB = {
  base: C.splitLib(W.base.nodes.find(n => n.name === 'Shared Library').parameters.jsCode),
  cand: C.splitLib(W.cand.nodes.find(n => n.name === 'Shared Library').parameters.jsCode),
};
const rawLibText = v => W[v].nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const code = (v, n) => { const x = W[v].nodes.find(y => y.name === n); if (!x) throw new Error(v + ' lacks node ' + n); return x.parameters.jsCode; };
const R = { files: {}, sections: {}, gates: [], controls: [] };
for (const k of ['base', 'cand', 'baseChild', 'candChild']) R.files[k] = { path: P[k], sha256: C.sha256hex(fs.readFileSync(P[k], 'utf8')) };
const gate = (name, ok, detail) => R.gates.push({ name, ok: !!ok, detail });
const control = (fix, name, ok, detail) => R.controls.push({ fix, name, ok: !!ok, detail });

function mkDollar(map, paramsMap = {}) {
  return name => {
    const p = paramsMap[name] || {};
    if (!(name in map)) {
      const nx = () => { throw new Error("Node '" + name + "' hasn't been executed"); };
      return { isExecuted: false, first: nx, all: nx, params: p };
    }
    const v = map[name]; const items = Array.isArray(v) ? v : [v];
    return { isExecuted: true, first: () => ({ json: items[0] }), all: () => items.map(j => ({ json: j })), params: p };
  };
}
async function runNode(src, map, inputs, paramsMap = {}) {
  const $ = mkDollar(map, paramsMap);
  const inArr = Array.isArray(inputs) ? inputs : [inputs];
  const $input = { first: () => ({ json: inArr[0] }), all: () => inArr.map(j => ({ json: j })) };
  return await new Function('$', '$input', '$execution', 'return (async()=>{\n' + src + '\n})();')($, $input, { id: 'replay', customData: { set() {}, get() { return null; } } });
}
function liftDecl(lines, start, max) {
  let acc = '';
  for (let i = start; i < Math.min(lines.length, start + (max || 40)); i++) {
    acc += (acc ? '\n' : '') + lines[i];
    try { new vm.Script('(function(){' + acc + '\n})'); return acc; } catch (e) { }
  }
  throw new Error('declaration at ' + start + ' does not close');
}
const stripAt = r => { const o = { ...r }; delete o.at; return o; };
const dbStatus = r => r ? (r.cure_status === 'UNCURED' && /RECORD-ONLY/.test(String(r.cure_reason)) ? 'RECORD-ONLY' : r.cure_status) : null;
const romeF = r => ({ gr1: r.challenger_r1, gr2: r.challenger_r2, cr1: r.defender_r1, cr2: r.defender_r2, cr3: r.defender_r3, dr3: r.challenger_r3, cr4: r.defender_r4, dr4: r.challenger_r4 });

(async () => {
  // =================================================================================================
  // SECTION 1: Baseline / ASK 445 Revert / Structure / Security Invariants
  // =================================================================================================
  const upMain = unpack(P.cand, null);
  const upChild = unpack(P.candChild, null, { libFrom: P.cand });
  gate('1. Unpack & verify candidate main (V1-V5, V1b /*MIDX*//*LIDX*/) passes ok:true', upMain.report.ok && upMain.report.checks.V1b_idx_matches_exact_offsets === true, JSON.stringify(upMain.report.checks));
  gate('1. Unpack & verify candidate child (V4b, V5, indexed rebuild) passes ok:true', upChild.report.ok, JSON.stringify(upChild.report.checks));
  gate('1. Package A efficiency transforms actually applied (Shared Library has /*MIDX*//*LIDX*/, 6 Reread nodes are stubs, all loader sites indexed)', C.hasIdx(LIB.cand.tail) && ['Reread Build', 'Alt Reread Build', 'Reread Record', 'Alt Reread Record'].every(n => C.isStub(code('cand', n))) && ['R2 Alt Reread Build', 'R2 Alt Reread Record'].every(n => C.isStub(code('candChild', n))) && W.cand.nodes.every(n => n.name === 'Shared Library' || n.name === 'Library Check' || n.name === 'Library Sha (ASK 422a)' || !String((n.parameters || {}).jsCode || '').includes("JSON.parse(T.slice(T.indexOf('\\n/*LIB*/')")), 'lib_lines=' + LIB.cand.lines.length + ' map=' + Object.keys(LIB.cand.map).length);

  // Byte-for-byte revert check on main and child
  const rev = JSON.parse(fs.readFileSync(P.revert, 'utf8'));
  const applyRev = (wfOrig, revSec, wfBaseRaw) => {
    const w = JSON.parse(JSON.stringify(wfOrig));
    for (const r of revSec.nodes) {
      const n = w.nodes.find(x => x.name === r.node);
      if (!n || C.sha256hex(n.parameters.jsCode) !== r.cand_sha256) return { ok: false, why: 'cand sha mismatch on ' + r.node };
      n.parameters.jsCode = r.base_jsCode;
    }
    const baseObj = C.loadWorkflow(wfBaseRaw);
    const revertedWrapped = C.loadWorkflow(fs.readFileSync(P.cand, 'utf8')).wrapper ? { ...JSON.parse(fs.readFileSync(wfOrig === W.cand ? P.cand : P.candChild, 'utf8')), ...(C.loadWorkflow(wfBaseRaw).wrapper ? { workflow: w } : {}) } : null;
    const sameNodes = JSON.stringify(w) === JSON.stringify(baseObj.wf);
    return { ok: sameNodes, count: revSec.nodes.length };
  };
  const revM = applyRev(W.cand, rev.main, fs.readFileSync(P.base, 'utf8'));
  const revC = applyRev(W.candChild, rev.child, fs.readFileSync(P.baseChild, 'utf8'));
  gate('1. ASK 445 revert restores 100% byte-identical workflow objects for BOTH main and child', revM.ok && revC.ok, 'main reverted=' + revM.count + ' nodes (' + revM.ok + '), child reverted=' + revC.count + ' nodes (' + revC.ok + ')');

  // headerParameters preserved 61/61 + no non-jsCode diffs + no prompt/model/reasoning/LIB[0..3909] edits
  const hdrCount = w => w.nodes.filter(n => n.parameters && n.parameters.headerParameters).length;
  const hdrSame = (w1, w2) => JSON.stringify(w1.nodes.map(n => n.parameters && n.parameters.headerParameters)) === JSON.stringify(w2.nodes.map(n => n.parameters && n.parameters.headerParameters));
  gate('1. headerParameters preserved cleanly (61/61 main, child unchanged)', hdrCount(W.cand) === 61 && hdrSame(W.base, W.cand) && hdrSame(W.baseChild, W.candChild), 'main=' + hdrCount(W.cand) + ' child=' + hdrCount(W.candChild));
  const lib0to3909Same = LIB.base.lines.length === 3910 && LIB.base.lines.every((l, i) => l === LIB.cand.lines[i]);
  const childNonTargetRR = code('baseChild', 'Reread Record') === code('candChild', 'Reread Record');
  const patchObj = JSON.parse(fs.readFileSync(P.patch, 'utf8'));
  const badGuardText = patchObj.ops.filter(o => /\bDG-?\d|drift guard|drift_guard|Conclusion #|Sight \d|corpus/i.test(String(o.replace || '')));
  gate('1. LIB[0..3909] byte-identical, child non-target Reread Record untouched, zero DG/corpus/doctrine (Rulings 382/383)', lib0to3909Same && childNonTargetRR && badGuardText.length === 0, 'libSame=' + lib0to3909Same + ' childRR=' + childNonTargetRR + ' guardHits=' + badGuardText.length);

  // =================================================================================================
  // SECTION 2: 2A Selective Index Verification, Tamper Controls, Isolated Execution & Benchmark
  // =================================================================================================
  const candRawLib = rawLibText('cand');
  const candLibSha16 = C.libSha16(LIB.cand.lines);
  const candMapSha16 = C.mapSha16(LIB.cand.map, 'engine');

  // Test Library Check, Library Sha (ASK 422a), and child Library Check (ASK 422a)
  const lcRes = await runNode(code('cand', 'Library Check'), { 'Shared Library': {} }, [{ ok: 1 }], { 'Shared Library': { jsCode: candRawLib } });
  const lshaRes = await runNode(code('cand', 'Library Sha (ASK 422a)'), { 'Shared Library': {} }, [{ test: 1 }], { 'Shared Library': { jsCode: candRawLib } });
  const clcRes = await runNode(code('candChild', 'Library Check (ASK 422a)'), {}, [{ pass: { lib: candRawLib, lib_sha: lshaRes[0].json.__lib422, map_sha: lshaRes[0].json.__map422, extra: 7 } }]);
  control('2A', 'P Library Check, Library Sha (ASK 422a), and child Library Check (ASK 422a) pass with matching SHAs (same:true, pass.lib stripped)',
    lcRes[0].json.ok === 1 && lshaRes[0].json.__lib422 === candLibSha16 && lshaRes[0].json.__map422 === candMapSha16 && clcRes[0].json.lib422 && clcRes[0].json.lib422.same === true && clcRes[0].json.pass.lib === undefined && clcRes[0].json.pass.extra === 7,
    JSON.stringify({ lib422: lshaRes[0].json.__lib422, map422: lshaRes[0].json.__map422, child: clcRes[0].json.lib422 }));

  // Extract every loader site in cand & candChild and execute ONLY the indexed slice loader in a fresh isolated Function scope
  const IDX_EXPR_RX = /\(T=>\{(const __K=(?:"[^"]+"|'[^']+'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8[\s\S]*?if\(S\.length!==M\.n\)throw new Error\([^)]+\);)return .+?;\}\)\(\$\('(?:Shared Library|Alternate Pass In)'\)[^)]*\)/g;
  const IDX_STMT_RX = /const __S=\(T=>\{(const __K=(?:"[^"]+"|'[^']+'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8[\s\S]*?if\(S\.length!==M\.n\)throw new Error\([^)]+\);)return S;\}\)\(\$\('(?:Shared Library|Alternate Pass In)'\)[^)]*\);/g;

  // Actually extract the clean inner loader body from EVERY node in cand & candChild
  const sites = [];
  let unindexedSites = [];
  for (const [wfKey, wfObj] of [['cand', W.cand], ['candChild', W.candChild]]) {
    for (const n of wfObj.nodes) {
      const c = n.parameters && n.parameters.jsCode;
      if (typeof c !== 'string' || n.name === 'Shared Library' || !C.isStub(c) || c.includes('/*LIB*/') === false) continue;
      if (n.name === 'Library Check' || n.name === 'Library Sha (ASK 422a)' || n.name === 'Library Check (ASK 422a)') continue;
      const rx = /const __K=("[^"]+"|'[^']+'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8,b=T\.lastIndexOf\('\\n\/\*MAP\*\/'\),c=T\.lastIndexOf\('\\n\/\*END\*\/'\),mi=T\.indexOf\('\\n\/\*MIDX\*\/\\n',c\),li=T\.indexOf\('\\n\/\*LIDX\*\/',c\),le=T\.indexOf\('\\n',li\+9\);[\s\S]*?if\(S\.length!==M\.n\)throw new Error\([^\n;]+\);/g;
      const ms = [...c.matchAll(rx)];
      if (!ms.length) { unindexedSites.push(wfKey + ':' + n.name); continue; }
      for (const m of ms) {
        const kLit = m[1];
        const key = kLit[0] === '"' ? JSON.parse(kLit) : kLit.slice(1, -1).replace(/\\'/g, "'");
        sites.push({ wf: wfKey, node: n.name, key, loaderBody: m[0] });
      }
    }
  }

  let allRebuildExact = sites.length > 0 && unindexedSites.length === 0;
  const rebuildMismatches = unindexedSites.slice();
  const parsedBytesPerSite = [];
  const fns = sites.map(s => ({ s, fn: new Function('T', s.loaderBody + '\nreturn S;') }));
  const t0Cand = performance.now();
  for (const { s, fn } of fns) {
    try {
      const S = fn(candRawLib);
      const expected = C.rebuild(LIB.cand.lines, LIB.cand.map[s.key]);
      if (S !== expected) { allRebuildExact = false; rebuildMismatches.push(s.wf + ':' + s.node + ':' + s.key); }
      const m = C.rebuildIndexed(candRawLib, s.key);
      parsedBytesPerSite.push({ wf: s.wf, node: s.node, key: s.key, mapBytes: m.mapSliceBytes, libBytes: m.libSliceBytes, totalBytes: m.mapSliceBytes + m.libSliceBytes, S_len: S.length });
    } catch (e) {
      allRebuildExact = false;
      rebuildMismatches.push(s.wf + ':' + s.node + ':err=' + e.message);
    }
  }
  const msCand = performance.now() - t0Cand;

  // Baseline live equivalent parse benchmark across the 144 pre-existing sites (full /*LIB*/ + /*MAP*/)
  const liveSiteBytes = LIB.base.libJson.length + LIB.base.mapJson.length;
  const basePreExistingCount = 144;
  const mainPre = parsedBytesPerSite.filter(x => x.wf === 'cand' && !/Reread (Build|Record)$/.test(x.node));
  const childPre = parsedBytesPerSite.filter(x => x.wf === 'candChild' && !/Reread (Build|Record)$/.test(x.node));
  const mainPreBytes = mainPre.reduce((a, x) => a + x.totalBytes, 0);
  const childPreBytes = childPre.reduce((a, x) => a + x.totalBytes, 0);
  const candPreExistingTotal = mainPreBytes + childPreBytes;
  const candAllSitesTotal = parsedBytesPerSite.reduce((a, x) => a + x.totalBytes, 0);
  const basePreExistingTotal = basePreExistingCount * liveSiteBytes;
  const t0Base = performance.now();
  const baseRaw = rawLibText('base');
  for (let i = 0; i < basePreExistingCount; i++) {
    const L = JSON.parse(baseRaw.slice(baseRaw.indexOf('\n/*LIB*/') + 8, baseRaw.lastIndexOf('\n/*MAP*/')));
    const M = JSON.parse(baseRaw.slice(baseRaw.lastIndexOf('\n/*MAP*/') + 8, baseRaw.lastIndexOf('\n/*END*/'))).REFP;
    const S = M.p.map(e => typeof e === 'number' ? L[e] : typeof e[0] === 'string' ? e[0] : L.slice(e[0], e[1] + 1).join('\n')).join('\n');
    if (S.length !== M.n) throw new Error('base fail');
  }
  const msBase = performance.now() - t0Base;
  const sortedBytes = parsedBytesPerSite.map(x => x.totalBytes).sort((a, b) => a - b);
  const bench2A = {
    live_bytes_per_site: liveSiteBytes,
    live_sites: basePreExistingCount,
    live_total_parsed_bytes: basePreExistingTotal,
    main_130_live_bytes: 130 * liveSiteBytes,
    main_130_cand_bytes: mainPreBytes,
    main_130_reduction_pct: mainPre.length ? +((1 - mainPreBytes / (130 * liveSiteBytes)) * 100).toFixed(2) : 0,
    child_14_live_bytes: 14 * liveSiteBytes,
    child_14_cand_bytes: childPreBytes,
    cand_sites_preexisting: mainPre.length + childPre.length,
    cand_total_parsed_bytes_preexisting: candPreExistingTotal,
    cand_reduction_pct_preexisting: sites.length ? +((1 - candPreExistingTotal / basePreExistingTotal) * 100).toFixed(2) : 0,
    cand_sites_all_including_2B: sites.length,
    cand_total_parsed_bytes_all: candAllSitesTotal,
    cand_min_bytes: sortedBytes.length ? sortedBytes[0] : 0,
    cand_median_bytes: sortedBytes.length ? sortedBytes[Math.floor(sortedBytes.length / 2)] : 0,
    cand_max_bytes: sortedBytes.length ? sortedBytes[sortedBytes.length - 1] : 0,
    wall_ms_base_144_sites: +msBase.toFixed(2),
    wall_ms_cand_all_sites: +msCand.toFixed(2),
  };
  R.sections.benchmark_2A = bench2A;

  control('2A', 'P every loader site (' + sites.length + ' total: 134 main + 16 child) executes in fresh isolated scope and rebuilds 100% byte-identical MAP source vs C.rebuild',
    sites.length === 150 && unindexedSites.length === 0 && allRebuildExact, sites.length + ' indexed sites; issues: ' + (rebuildMismatches.slice(0, 6).join(',') || 'none'));
  control('2A', 'P every non-2B MAP key across 76 original MAP entries produces 100% byte-identical source between live 90b28664 and candidate',
    Object.keys(LIB.base.map).every(k => C.rebuild(LIB.base.lines, LIB.base.map[k]) === C.rebuild(LIB.cand.lines, LIB.cand.map[k])),
    Object.keys(LIB.base.map).length + '/76 identical');
  control('2A', 'P benchmark shows >90% parsed JSON byte reduction (' + bench2A.cand_reduction_pct_preexisting + '% saved; ' + bench2A.live_total_parsed_bytes + ' B -> ' + bench2A.cand_total_parsed_bytes_preexisting + ' B)',
    sites.length === 150 && bench2A.cand_reduction_pct_preexisting >= 90 && bench2A.wall_ms_cand_all_sites < bench2A.wall_ms_base_144_sites,
    JSON.stringify(bench2A));

  // Sample Form-B runtime execution in fresh isolated Function scope (REFP, __RL, PRESS LIST, L2C Extract, POSTURE Accept Build)
  {
    const sampleNodes = [['Init with Guards', /pkgREFP|REFP\.keys/], ['Enforcer Build', /__RL/], ['Accept Build', /POSTURE/]];
    let okIso = sites.length > 0; const info = [];
    for (const [nm] of sampleNodes) {
      const m = sites.find(s => s.wf === 'cand' && s.node === nm);
      if (!m) { okIso = false; info.push(nm + ':missing'); continue; }
      try {
        const S = new Function('T', m.loaderBody + '\nreturn S;')(candRawLib);
        if (S !== C.rebuild(LIB.cand.lines, LIB.cand.map[m.key])) okIso = false;
        info.push(nm + ':' + m.key + '=' + S.length);
      } catch (e) { okIso = false; info.push(nm + ':err=' + e.message); }
    }
    control('2A', 'P isolated execution without globalThis works for helper-returning Form B modules (REFP, __RL, POSTURE Accept Build)', okIso, info.join('; '));
  }

  // Negative WRONG-IF tamper controls for 2A
  {
    const catchMsg = async (fn) => { try { await fn(); return null; } catch (e) { return String(e && e.message || e); } };
    // 1. 1-byte tamper in /*LIB*/ text (header unchanged)
    const idxLib = candRawLib.indexOf('\n/*LIB*/') + 20;
    const tLib = candRawLib.slice(0, idxLib) + (candRawLib[idxLib] === 'a' ? 'b' : 'a') + candRawLib.slice(idxLib + 1);
    const eMainLib = await catchMsg(() => runNode(code('cand', 'Library Check'), { 'Shared Library': {} }, [{ ok: 1 }], { 'Shared Library': { jsCode: tLib } }));
    const eChildLib = await catchMsg(() => runNode(code('candChild', 'Library Check (ASK 422a)'), {}, [{ pass: { lib: tLib, lib_sha: candLibSha16, map_sha: candMapSha16 } }]));
    control('2A', 'N 1-byte tamper in /*LIB*/ text fails closed in main Library Check (pkgLIB2) and child Library Check (pkgLIB1)',
      eMainLib && eMainLib.startsWith('pkgLIB2:') && eChildLib && eChildLib.startsWith('pkgLIB1:'), eMainLib + ' | ' + eChildLib);

    // 2. 1-byte tamper in ASK 661 header SHA
    const tHdr = candRawLib.replace(/library sha ([0-9a-f]{16})/, (_, h) => 'library sha ' + (h[0] === '0' ? '1' : '0') + h.slice(1));
    const eHdr = await catchMsg(() => runNode(code('cand', 'Library Check'), { 'Shared Library': {} }, [{ ok: 1 }], { 'Shared Library': { jsCode: tHdr } }));
    control('2A', 'N 1-byte tamper in ASK 661 header fails closed (pkgLIB2)', eHdr && eHdr.startsWith('pkgLIB2:'), eHdr);

    // 3. 1-byte tamper in /*LIDX*/ slice offset for a line actually used by Judge Enforcer Build + missing /*MIDX*/ index -> stub throws pkgLIB:
    const liPos = candRawLib.indexOf('\n/*LIDX*/') + 9;
    const stub0 = sites.find(s => s.wf === 'cand' && s.node === 'Judge Enforcer Build');
    let usedLineIdx = 0;
    if (stub0 && LIB.cand.map[stub0.key]) {
      const firstNum = LIB.cand.map[stub0.key].p.find(e => typeof e === 'number' || typeof e[0] === 'number');
      usedLineIdx = typeof firstNum === 'number' ? firstNum : firstNum[0];
    }
    const offPos = liPos + usedLineIdx * 12 + 6;
    const tSlice = liPos >= 9 ? candRawLib.slice(0, offPos) + 'zzzzzz' + candRawLib.slice(offPos + 6) : candRawLib;
    const eSlice = stub0 ? await catchMsg(() => { new Function('T', stub0.loaderBody + '\nreturn S;')(tSlice); }) : null;
    const eNoIdx = stub0 ? await catchMsg(() => { new Function('T', stub0.loaderBody + '\nreturn S;')(rawLibText('base')); }) : null;
    control('2A', 'N 1-byte /*LIDX*/ slice tamper and missing /*MIDX*/ both fail closed in stub (pkgLIB:)',
      !!(stub0 && eSlice && eSlice.includes('pkgLIB:') && eNoIdx && eNoIdx.includes('pkgLIB:')), eSlice + ' | ' + eNoIdx);
  }

  // =================================================================================================
  // SECTION 3: 2B Reread Consolidation + Full Phase 3A Parity (101 E-REREAD rows + synthetic controls)
  // =================================================================================================
  const rereadTargets = [
    ['base', 'cand', 'Reread Build', ['Send Back Record', 'Judge Enforcer Build'], false],
    ['base', 'cand', 'Alt Reread Build', ['Alt Send Back Record', 'Alt Judge Enforcer Build'], false],
    ['baseChild', 'candChild', 'R2 Alt Reread Build', ['R2 Alt Send Back Record', 'R2 Alt Judge Enforcer Build', 'Alternate Pass In'], true],
    ['base', 'cand', 'Reread Record', ['Reread Build', 'Send Back Build'], false],
    ['base', 'cand', 'Alt Reread Record', ['Alt Reread Build', 'Alt Send Back Build'], false],
    ['baseChild', 'candChild', 'R2 Alt Reread Record', ['R2 Alt Reread Build', 'R2 Alt Send Back Build', 'Alternate Pass In'], true],
  ];
  let r2bRebuildOk = true, r2bAsk456Ok = true; const r2bDetail = [];
  for (const [bKey, cKey, nodeName, reqDollar, isChild] of rereadTargets) {
    const stubCode = code(cKey, nodeName);
    const liveCode = code(bKey, nodeName);
    let rebuilt = '';
    try { rebuilt = C.rebuildIndexed(candRawLib, nodeName).S; } catch (e) { rebuilt = ''; }
    const declLine = stubCode.split('\n')[0];
    const declaredDollar = new Set([...declLine.matchAll(/\$\("([^"]+)"\)/g)].map(m => m[1]));
    const actualDollar = new Set([...rebuilt.matchAll(/\$\(['"]([^'"]+)['"]\)/g)].map(m => m[1]));
    if (isChild) actualDollar.add('Alternate Pass In');
    const missing456 = [...actualDollar].filter(x => !declaredDollar.has(x));
    const exactMatch = rebuilt === liveCode && C.isStub(stubCode);
    if (!exactMatch) r2bRebuildOk = false;
    if (missing456.length || !reqDollar.every(x => declaredDollar.has(x))) r2bAsk456Ok = false;
    r2bDetail.push(nodeName + '(exact=' + exactMatch + ',missing456=' + (missing456.join(',') || 'none') + ')');
  }
  control('2B', 'P all 6 Reread Build/Record nodes are stubs whose rebuilt sources match live 90b28664/90938225 byte-for-byte', r2bRebuildOk, r2bDetail.join('; '));
  control('2B', 'P ASK 456 Read-Line Gate: all 6 Reread stubs literally declare every $() node read in if(false){...} (+ Alternate Pass In in child)', r2bAsk456Ok, r2bDetail.join('; '));
  control('2B', 'P __MAPEXTRA422 unchanged and child Library Check (ASK 422a) reports same:true with 82 total MAP entries',
    JSON.stringify(C.MAPEXTRA422) === JSON.stringify(['REFP', 'Alternate Merge CPD']) && Object.keys(LIB.cand.map).length === 82 && clcRes[0].json.lib422.same === true,
    'map_entries=' + Object.keys(LIB.cand.map).length + ' child_same=' + clcRes[0].json.lib422.same);

  // Full runtime execution parity across all 101 stored E-REREAD rows + synthetic Reread Build + Panel Check
  const sbRows = ELOG.filter(e => e.kind === 'send_back' && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(e.rule) && /^SEND-BACK /.test(e.cure_reason || '') && !/^SEND-BACK NOT SENT/.test(e.cure_reason || '')).sort((a, b) => a.id - b.id);
  const passes = []; { let cur = null, prev = null; for (const e of sbRows) { const cont = prev && prev.run_token === e.run_token && prev.seat === e.seat && prev.seat_role === e.seat_role && ELOG.filter(x => x.id > prev.id && x.id < e.id && x.run_token === e.run_token && x.kind === 'send_back' && x.seat !== e.seat && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(x.rule)).length === 0; if (!cont || e.full_reply != null) { cur = { run: e.run_token, seat: e.seat, role: e.seat_role, txt: e.full_reply, err: e.reply_error, rows: [] }; passes.push(cur); } cur.rows.push(e); prev = e; } }
  const fromOf = (run, seat, role, sid) => { const p = passes.find(p => p.run === run && p.seat === seat && p.role === role); if (!p) return null; const k = +String(sid).slice(1) - 1; return p.rows[k] ? String(p.rows[k].flagged_line) : null; };
  const rr = ELOG.filter(e => e.rule === 'E-REREAD').sort((a, b) => a.id - b.id);
  const ex = []; { let cur = null, prev = null; for (const e of rr) { const cont = prev && prev.run_token === e.run_token && prev.seat_role === e.seat_role; if (!cont) { cur = { run: e.run_token, role: e.seat_role, rows: [] }; ex.push(cur); } cur.rows.push(e); prev = e; } }
  const NODES = { panel: { R: 'Reread Record', B: 'Reread Build', S: 'Send Back Build' }, alternate: { R: 'Alt Reread Record', B: 'Alt Reread Build', S: 'Alt Send Back Build' }, r2: { R: 'R2 Alt Reread Record', B: 'R2 Alt Reread Build', S: 'R2 Alt Send Back Build' } };
  const rebuildRR = x => {
    const made = x.rows.filter(e => /^SECOND READING of/.test(e.cure_reason || '')), nm = x.rows.filter(e => /^SECOND READING NOT MADE/.test(e.cure_reason || ''));
    const calls = []; for (const e of made) { if (e.full_reply != null || !calls.length) calls.push({ rows: [], txt: e.full_reply, err: e.reply_error }); calls[calls.length - 1].rows.push(e); }
    const B = calls.map(c => ({ rr_skip: false, run_token: x.run, not_checked: [], ids: c.rows.map(e => { const m = String(e.item).match(/^(S\d+)\s+(E-[A-Z0-9]+)(?:\s+([\s\S]*))?$/); const fr = String(e.cure_reason).match(/ \| FIRST READING \(([^)]+)\): ([\s\S]*)$/); const o = { id: fr ? fr[1] : '?', seat: e.seat, sid: m ? m[1] : '?', rule: m ? m[2] : '?', item: m ? (m[3] || null) : null, to: String(e.flagged_line), reason: fr ? fr[2] : '' }; o.from = fromOf(x.run, e.seat, x.role, o.sid); return o; }) }));
    if (B.length) B[0].not_checked = nm.map(e => { const mm = String(e.cure_reason).match(/^SECOND READING NOT MADE \(pkgVP1; RECORD-ONLY\): ([\s\S]*)$/); const it = String(e.item).split(' '); return e.seat + ' ' + it[0] + ' (' + it.slice(1).join(' ') + '): ' + (mm ? mm[1] : ''); });
    const Rr = calls.map(c => c.err ? { error: { message: c.err } } : { choices: [{ message: { content: c.txt || '' } }] });
    const models = [...new Set(x.rows.map(e => e.seat))].map(s => ({ seat: s, api_model: (x.rows.find(e => e.seat === s) || {}).judge_model }));
    return { B, Rr, models };
  };
  let rrRuntimeExact = true; const rrDiffs = []; let rrRowCount = 0;
  for (const x of ex) {
    const which = x.role === 'panel' ? 'panel' : 'alternate';
    const nn = NODES[which], r2nn = NODES.r2;
    const { B, Rr, models } = rebuildRR(x);
    const mapBase = { [nn.B]: B.length ? B : [{ rr_skip: true, rr_why: '', not_checked: [] }], [nn.S]: models };
    const ob = (await runNode(code('base', nn.R), mapBase, Rr.length ? Rr : [{}]))[0].json;
    const oc = (await runNode(code('cand', nn.R), mapBase, Rr.length ? Rr : [{}], { 'Shared Library': { jsCode: candRawLib } }))[0].json;
    rrRowCount += (oc.rr_rows || []).length;
    const norm = o => JSON.stringify((o.rr_rows || []).map(stripAt)) + '|' + JSON.stringify(o.rr_dlu || []) + '|' + JSON.stringify(o.reread || {});
    if (norm(ob) !== norm(oc)) { rrRuntimeExact = false; rrDiffs.push(x.run + ' ' + x.role + ' main'); }
    if (which === 'alternate') {
      const mapB2 = { [r2nn.B]: B.length ? B : [{ rr_skip: true, rr_why: '', not_checked: [] }], [r2nn.S]: models };
      const ob2 = (await runNode(code('baseChild', r2nn.R), mapB2, Rr.length ? Rr : [{}]))[0].json;
      const oc2 = (await runNode(code('candChild', r2nn.R), { ...mapB2, 'Alternate Pass In': { pass: { lib: candRawLib } } }, Rr.length ? Rr : [{}]))[0].json;
      if (norm(ob2) !== norm(oc2) || norm(oc) !== norm(oc2)) { rrRuntimeExact = false; rrDiffs.push(x.run + ' ' + x.role + ' child'); }
    }
  }
  control('2B', 'P Reread Record / Alt Reread Record / R2 Alt Reread Record produce 100% byte-identical runtime output (0 diffs across ' + rrRowCount + '/101 rows, main & child)',
    rrRowCount === 101 && rrRuntimeExact, 'rows=' + rrRowCount + ' diffs=' + (rrDiffs.join(',') || 'none'));

  // Synthetic Reread Build runtime check (main, alt, child R2 alt)
  {
    const sys = 'SYS'; const mkU = (hdr, items) => 'RULES\n\n[THE ROUNDS IN FULL: 10 characters, md5 abcdef01; the same in every call of this run]\n\n' + hdr + '\n\n' + items.map(i => 'ITEM ' + i.id.split('.')[0] + ' (seat ' + i.seat + ')\nflagged: ' + i.fl + '\nREPLY LINES DUE FOR THIS ITEM: ' + i.id).join('\n\n');
    const it1 = { id: 'C1.1', seat: 'sol', fl: 'D6 vs C4: DEFENDER LINK BROKEN -- old' }, it2 = { id: 'C2.1', seat: 'sol', fl: 'RESULT: CHALLENGER WINS -- old' };
    const JB = [{ body: { model: 'm', max_tokens: 8000, messages: [{ content: sys }, { content: mkU("THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL: P7", [it1]) }] }, ids: [{ id: 'C1.1', seat: 'sol', rule: 'E-COL', item: 'COLLISION D6 vs C4', flagged_line: it1.fl }], run_token: 'SYN' }, { body: { model: 'm', max_tokens: 8000, messages: [{ content: sys }, { content: mkU("THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL: P9", [it2]) }] }, ids: [{ id: 'C2.1', seat: 'sol', rule: 'E-RES', item: 'RESULT REASON', flagged_line: it2.fl }], run_token: 'SYN' }];
    const PASS = { run_token: 'SYN', sb_items: [{ seat: 'sol', sid: 'S4', rule: 'E-COL', item: 'COLLISION D6 vs C4', ans: 'CHANGE', to: 'D6 vs C4: UNDERDETERMINED -- new -- GROUND: x', line: it1.fl, reason: '(right: STANDS): x' }, { seat: 'sol', sid: 'S17', rule: 'E-RES', item: 'RESULT REASON', ans: 'CHANGE', to: 'RESULT: UNDERDETERMINED -- new', line: it2.fl, reason: '(right: DOES NOT FOLLOW): y' }] };
    const bM = await runNode(code('base', 'Reread Build'), { 'Send Back Record': PASS, 'Judge Enforcer Build': JB }, {});
    const cM = await runNode(code('cand', 'Reread Build'), { 'Send Back Record': PASS, 'Judge Enforcer Build': JB }, {}, { 'Shared Library': { jsCode: candRawLib } });
    const bA = await runNode(code('base', 'Alt Reread Build'), { 'Alt Send Back Record': PASS, 'Alt Judge Enforcer Build': JB }, {});
    const cA = await runNode(code('cand', 'Alt Reread Build'), { 'Alt Send Back Record': PASS, 'Alt Judge Enforcer Build': JB }, {}, { 'Shared Library': { jsCode: candRawLib } });
    const bR2 = await runNode(code('baseChild', 'R2 Alt Reread Build'), { 'R2 Alt Send Back Record': PASS, 'R2 Alt Judge Enforcer Build': JB }, {});
    const cR2 = await runNode(code('candChild', 'R2 Alt Reread Build'), { 'R2 Alt Send Back Record': PASS, 'R2 Alt Judge Enforcer Build': JB, 'Alternate Pass In': { pass: { lib: candRawLib } } }, {});
    control('2B', 'P Reread Build / Alt Reread Build / R2 Alt Reread Build stubs produce 100% byte-identical JSON output (including prompts & from)',
      JSON.stringify(bM) === JSON.stringify(cM) && JSON.stringify(bA) === JSON.stringify(cA) && JSON.stringify(bR2) === JSON.stringify(cR2),
      'main=' + (JSON.stringify(bM) === JSON.stringify(cM)) + ' alt=' + (JSON.stringify(bA) === JSON.stringify(cA)) + ' r2=' + (JSON.stringify(bR2) === JSON.stringify(cR2)));
  }

  // =================================================================================================
  // SECTION 4: 2C Assume Check Build Single-Pass Parsing (Zero-Diff + Parse-Call Reduction Benchmark)
  // =================================================================================================
  const acbSummary = [];
  let acbZeroDiffRuns = true;
  for (const run of RUNS) {
    const r = ROUNDS.find(x => x.run_token === run);
    const map = { 'Init Seats': { run_token: run }, 'Resolve Seats': { enforcer: { api_model: 'test-model', max_tokens: 8000 } }, 'Final Output': romeF(r) };
    const ob = (await runNode(code('base', 'Assume Check Build'), map, {}))[0].json;
    const oc = (await runNode(code('cand', 'Assume Check Build'), map, {}))[0].json;
    const eq = JSON.stringify(ob) === JSON.stringify(oc);
    if (!eq) acbZeroDiffRuns = false;
    acbSummary.push({ run, equal: eq, prem_count: (oc.prem || []).length, presses_count: (oc.presses || []).length, prompt_sha256: C.sha256hex((((oc.body || {}).messages || [])[1] || {}).content || '') });
  }
  control('2C', 'P Assume Check Build produces 100% byte-identical output across all 5 stored runs (prem, presses, press_vq, prompt_sha256)', acbZeroDiffRuns, acbSummary.map(x => x.run.slice(5, 10) + ':' + (x.equal ? 'OK' : 'DIFF') + '(' + x.prem_count + 'p)').join(' '));

  // Edge cases: NULL, empty, missing heading, duplicate heading, no ASSUMES, GR1->GR2 carry-forward, R2 STEP:
  {
    const makeF = o => ({ gr1: '', gr2: '', cr1: '', cr2: '', cr3: '', dr3: '', cr4: '', dr4: '', ...o });
    const edgeCases = [
      ['NULL Final Output', null],
      ['Empty rounds', makeF({})],
      ['No UNSUPPORTED-L4 heading', makeF({ gr2: 'Just some text', cr3: 'Another text' })],
      ['Duplicate UNSUPPORTED-L4 heading + # markdown items', makeF({
        gr1: '## UNSUPPORTED-L4 PREMISES\n1. LINK 1 Quote [CR1]: "Joseph her husband was a just man" -- ASSUMES: Joseph was a righteous husband -- ROWS GIVE: Mt 1:19\n\n### OTHER\ntext\n## UNSUPPORTED-L4 PREMISES\n2. ignored second section',
        gr2: '### UNSUPPORTED-L4 PREMISES\n1. LINK 1 Quote [CR1]: "Joseph her husband was a just man"\n2. LINK 2 Quote [CR2]: "fear not to take unto thee Mary thy wife" -- ASSUMES: Mary was betrothed -- ROWS GIVE: Mt 1:20',
        cr3: '## UNSUPPORTED-L4 PREMISES\n1. No assumes on this item.\n',
        cr2: 'UNSUPPORTED-L4 PREMISES\nSTEP: Quote [CR1]: "son of David" -- ASSUMES: Joseph of David -- ROWS GIVE: Mt 1:20',
      })],
    ];
    let edgeOk = true; const edgeDet = [];
    for (const [nm, F] of edgeCases) {
      const map = F ? { 'Init Seats': { run_token: 'EDGE' }, 'Resolve Seats': { enforcer: { api_model: 'm', max_tokens: 8000 } }, 'Final Output': F } : { 'Init Seats': { run_token: 'EDGE' }, 'Resolve Seats': { enforcer: { api_model: 'm', max_tokens: 8000 } } };
      const ob = (await runNode(code('base', 'Assume Check Build'), map, {}))[0].json;
      const oc = (await runNode(code('cand', 'Assume Check Build'), map, {}))[0].json;
      const eq = JSON.stringify(ob) === JSON.stringify(oc);
      if (!eq) edgeOk = false;
      edgeDet.push(nm + '=' + eq);
    }
    control('2C', 'P edge cases (NULL, empty, missing heading, duplicate heading + GR1 carry-forward + no ASSUMES + STEP:) produce 100% byte-identical output', edgeOk, edgeDet.join('; '));
  }

  // Instrument & measure parse-call reduction directly using base vs cand parsing functions
  {
    const instrParses = async (wfKey) => {
      const src = code(wfKey, 'Assume Check Build');
      // Wrap String.prototype.search temporarily via local wrapper? No, instrument UNSUPPORTED-L4 regex matches in isolated vm!
      let parseCount = 0;
      const instrumented = src.replace(/t\.search\(\/UNSUPPORTED-L4 PREMISES\/i\)/g, '((__c++),t.search(/UNSUPPORTED-L4 PREMISES/i))');
      let tot = 0; const perRun = {};
      for (const run of RUNS) {
        const r = ROUNDS.find(x => x.run_token === run);
        const map = { 'Init Seats': { run_token: run }, 'Resolve Seats': { enforcer: { api_model: 'm', max_tokens: 8000 } }, 'Final Output': romeF(r) };
        const $ = mkDollar(map); const $input = { first: () => ({ json: {} }), all: () => [{ json: {} }] };
        const res = await new Function('$', '$input', 'let __c=0;\n' + instrumented.replace(/return \[\{json:\{acx_skip:/g, 'return [{json:{__parses:__c,acx_skip:') + '\n')($, $input);
        const c = (res && res[0] && res[0].json && res[0].json.__parses) || 0;
        perRun[run.slice(5, 10)] = c; tot += c;
      }
      return { tot, perRun };
    };
    const bP = await instrParses('base'), cP = await instrParses('cand');
    R.sections.assume_check_2C = { runs: acbSummary, parse_calls_base: bP, parse_calls_cand: cP };
    control('2C', 'P single-pass parse benchmark reduces UNSUPPORTED-L4 PREMISES transcript parses across 5 runs (' + bP.tot + ' -> ' + cP.tot + ', <= 4/run including vp525R2)',
      cP.tot < bP.tot && Object.values(cP.perRun).every(n => n <= 4), 'base=' + JSON.stringify(bP) + ' | cand=' + JSON.stringify(cP));
  }

  // =================================================================================================
  // SECTION 5: Full Phase 2 + Phase 3A Non-Regression (honoring --out everywhere)
  // =================================================================================================
  fs.mkdirSync(path.dirname(P.out), { recursive: true });
  const p2Out = P.out + '_phase2';
  const hasReport = fs.existsSync(P.cand.replace(/\.json$/, '') + '.report.json');
  const p2 = hasReport ? spawnSync(process.execPath, [path.join(ROOT, 'tools', 'replay_phase2.js'), '--base', 'inputs/wf_main_moMxiV4Irg1uRBZN.json', '--cand', P.cand, '--out', p2Out], { cwd: ROOT, encoding: 'utf8' }) : { status: 1, stderr: 'missing .report.json for cand' };
  const p2rep = (hasReport && fs.existsSync(p2Out + '.json')) ? JSON.parse(fs.readFileSync(p2Out + '.json', 'utf8')) : null;
  const p2own = JSON.parse(fs.readFileSync(path.join(ROOT, 'replay', 'phase2_replay_report.json'), 'utf8'));
  const p2Same = !!(p2rep && Object.keys(p2own.sections).every(k => JSON.stringify(p2rep.sections[k]) === JSON.stringify(p2own.sections[k])));
  R.sections.phase2_non_regression = { exit: p2.status, summary: p2rep ? p2rep.summary : null, identical_to_graded_phase2: p2Same };
  gate('5. Phase 2 replay on Package A exits 0 with 61/61 controls, 29/29 gates, and identical sections to graded PHASE2-CANDIDATE rev 2',
    !!(p2.status === 0 && p2rep && p2rep.summary.controls_passed === 61 && p2rep.summary.controls === 61 && p2rep.summary.gates_passed === 29 && p2rep.summary.gates === 29 && p2Same),
    JSON.stringify({ exit: p2.status, summary: p2rep ? p2rep.summary : null, sectionsIdentical: p2Same }));

  // Panel Check live vs candidate parity (Phase 3A non-regression)
  {
    const pcNodeEq = code('base', 'Panel Check') === code('cand', 'Panel Check');
    const pcLines = code('cand', 'Panel Check').split('\n');
    const cls = liftDecl(pcLines, pcLines.findIndex(l => l.startsWith('function classify(')), 15);
    const stLine = pcLines.find(l => /^\s*const st=/.test(l));
    const classifyFn = new Function('RT', 'envelope', 'verdict', 'TAGS', 'STAND', 'intOrFail', cls + '\nreturn classify;')(' run_token=SYN', () => { throw new Error('no envelope'); }, null, [], [], null);
    const stFn = new Function('j', stLine.trim() + '\nreturn st;');
    const c403 = classifyFn('s', { error: { code: 403, message: 'Forbidden' } });
    const s403 = stFn({ error: { code: 403, message: 'Forbidden' } });
    const sTim = classifyFn('s', { error: { code: 'ETIMEDOUT', message: 'timeout' } });
    control('3A', 'P Phase 3A Panel Check (http_status + timeout + LIB[3562] dlu523RR) zero-regression',
      pcNodeEq && LIB.base.lines[3562] === LIB.cand.lines[3562] && c403.kind === 'refused' && s403 === 403 && sTim.kind === 'timeout' && stFn({ error: { code: 'ETIMEDOUT', message: 'timeout' } }) === null,
      'pcNodeEq=' + pcNodeEq + ' 403=' + c403.kind + '/' + s403 + ' ETIMEDOUT=' + sTim.kind);
  }

  // Final clean-run 42373 summary check
  const clean42373 = acbSummary.find(x => x.run === 'ODV1-42373-tg0w4edj');
  control('42373', 'P clean run 42373 Assume Check & Reread behavior preserved 100% identically live vs candidate',
    !!(clean42373 && clean42373.equal && rrRuntimeExact), JSON.stringify(clean42373));

  R.summary = { controls: R.controls.length, controls_passed: R.controls.filter(c => c.ok).length, gates: R.gates.length, gates_passed: R.gates.filter(g => g.ok).length };
  R.ok = R.controls.every(c => c.ok) && R.gates.every(g => g.ok);
  fs.writeFileSync(P.out + '.json', JSON.stringify(R, null, 1));
  fs.writeFileSync(P.out + '.md', toMarkdown(R));
  console.log(JSON.stringify({ ok: R.ok, summary: R.summary, benchmark_2A: R.sections.benchmark_2A, assume_check_2C_parses: { base: R.sections.assume_check_2C.parse_calls_base.tot, cand: R.sections.assume_check_2C.parse_calls_cand.tot }, failed_gates: R.gates.filter(g => !g.ok), failed_controls: R.controls.filter(c => !c.ok) }, null, 1));
  process.exit(R.ok ? 0 : 1);
})().catch(e => { console.error('HARNESS ERROR', e && e.stack || e); process.exit(2); });

function toMarkdown(R) {
  const esc = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const T = (h, rows) => '| ' + h.join(' | ') + ' |\n|' + h.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + r.map(esc).join(' | ') + ' |').join('\n') + '\n';
  let o = '# Package A (PHASE4-EFFICIENCY: 2A + 2B + 2C) Offline Replay Report\n\n';
  o += '**Controls: ' + R.summary.controls_passed + '/' + R.summary.controls + ' passed; Gates: ' + R.summary.gates_passed + '/' + R.summary.gates + ' held.**\n\n';
  o += 'Base: `' + path.basename(R.files.base.path) + '` (`' + R.files.base.sha256.slice(0, 16) + '`), child `' + path.basename(R.files.baseChild.path) + '` (`' + R.files.baseChild.sha256.slice(0, 16) + '`).\n';
  o += 'Candidate: `' + path.basename(R.files.cand.path) + '` (`' + R.files.cand.sha256.slice(0, 16) + '`), child `' + path.basename(R.files.candChild.path) + '` (`' + R.files.candChild.sha256.slice(0, 16) + '`).\n\n';
  o += '## 1. Gates\n\n' + T(['gate', 'held', 'detail'], R.gates.map(g => [g.name, g.ok ? 'YES' : 'NO', String(g.detail).slice(0, 300)]));
  const b = R.sections.benchmark_2A || {};
  o += '\n## 2. Benchmark (`2A` Selective Index vs Full Parse)\n\n' + T(['metric', 'value'], Object.entries(b).map(([k, v]) => [k, v]));
  const ac = R.sections.assume_check_2C || {};
  o += '\n## 3. Single-Pass Parsing (`2C` Assume Check Build)\n\n';
  o += 'Parse calls across 5 runs: base `' + ((ac.parse_calls_base || {}).tot) + '` -> candidate `' + ((ac.parse_calls_cand || {}).tot) + '` (`base`: `' + JSON.stringify((ac.parse_calls_base || {}).perRun) + '`, `cand`: `' + JSON.stringify((ac.parse_calls_cand || {}).perRun) + '`).\n\n';
  if (ac.runs) o += T(['run', 'zero-diff', 'premises', 'presses', 'prompt_sha256'], ac.runs.map(x => [x.run, x.equal ? 'YES' : 'NO', x.prem_count, x.presses_count, x.prompt_sha256.slice(0, 16)]));
  o += '\n## 4. Controls\n\n' + T(['item', 'control', 'pass', 'detail'], R.controls.map(c => [c.fix, c.name, c.ok ? 'PASS' : 'FAIL', String(c.detail).slice(0, 260)]));
  return o;
}
