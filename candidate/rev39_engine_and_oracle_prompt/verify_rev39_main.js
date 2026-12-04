'use strict';
/**
 * Adversarial Offline Verification Suite for Revision 39 Main
 * Package: REV39-ENGINE-AND-ORACLE-PROMPT
 *
 * Executes rebuilt Shared Library MAP sources + modified standalone nodes from
 * wf_main_rev38.json vs wf_main_rev39.json against real Run 44939 artifacts and
 * symmetric positive/negative controls. Zero live n8n, Supabase, or git writes.
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'candidate', 'rev38_sol62_enforcer_and_cache', 'wf_main_rev38.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev39.json');
const RUN_DIR = path.join(ROOT, 'inputs', 'run_44939');

function loadWf(p) {
  const raw = fs.readFileSync(p, 'utf8');
  return { raw, wf: C.loadWorkflow(raw).wf };
}

function getNode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  assert(n, 'Missing node: ' + name);
  return n;
}

function rebuildMap(wf, entryName) {
  const sl = getNode(wf, 'Shared Library');
  const parts = C.splitLib(sl.parameters.jsCode);
  return C.rebuild(parts.lines, parts.map[entryName]);
}

function makeDollar(nodesMap) {
  return (name) => {
    if (!(name in nodesMap)) throw new Error('Node not executed in test harness: ' + name);
    const val = nodesMap[name];
    return {
      isExecuted: val != null,
      first: () => ({ json: val }),
      all: () => (Array.isArray(val) ? val.map(x => ({ json: x })) : [{ json: val }]),
    };
  };
}

// Extract real vp524Verses from wf's Assume Check Build node
function extractRun44939Vq(wf) {
  const acb = getNode(wf, 'Assume Check Build').parameters.jsCode;
  const idx0 = acb.indexOf('const _d524=');
  const idx1 = acb.indexOf('const vp524Case=');
  assert(idx0 >= 0 && idx1 > idx0, 'Could not locate vp524Verses in Assume Check Build');
  const snippet = acb.slice(idx0, idx1) + '\nreturn vp524Verses;';
  const vp524Verses = new Function(snippet)();
  const defRounds = [1, 2, 3].map(i => fs.readFileSync(path.join(RUN_DIR, 'defender_r' + i + '.txt'), 'utf8'));
  const chalRounds = [1, 2, 3].map(i => fs.readFileSync(path.join(RUN_DIR, 'challenger_r' + i + '.txt'), 'utf8'));
  return {
    DEFENDER: vp524Verses(defRounds).map(v => v.w),
    CHALLENGER: vp524Verses(chalRounds).map(v => v.w),
  };
}

// Compile B7 + psGrades + nsgRefuse2024 + __b7R/__acxR + acx531Cure cleanly by extracting exact LIB lines
function compileFromLib(wf, dollarFn) {
  const sl = getNode(wf, 'Shared Library');
  const parts = C.splitLib(sl.parameters.jsCode);
  const lib = parts.lines;
  const sbb = rebuildMap(wf, 'Send Back Build');
  const sbr = rebuildMap(wf, 'Send Back Record');
  const gb = rebuildMap(wf, 'Gate Build');

  const wnStub = 'const wnOff390 = s => String(s == null ? "" : s);\n';
  const rlStub = 'const __RL = { readLine: () => null };\n';
  const ri3Line = lib.find(s => s.includes('function ri3Head2024('));
  assert(ri3Line, 'ri3Head2024 not found');
  const psIdx = lib.findIndex(s => s.includes('function psGrades('));
  assert(psIdx >= 0, 'psGrades not found');
  const psBlock = lib.slice(psIdx, psIdx + 8).join('\n');
  const bnsIdx = lib.findIndex(s => s.includes('function bnsFacts2024()'));
  assert(bnsIdx >= 0, 'bnsFacts2024 not found');
  const bnsLine = lib[bnsIdx];
  const nsgOnly = bnsLine.slice(bnsLine.indexOf('function bnsFacts2024()'));
  const b7Src = lib.slice(2491, 2509).join('\n');
  const b7RIdx = lib.findIndex(s => s.includes('const __b7R='));
  const impIdx = lib.findIndex(s => s.includes('const __acxR='));
  assert(b7RIdx >= 0 && impIdx >= 0, '__b7R/__acxR not found');

  // acx531 suite is lib[3563] (single element containing newlines)
  const acxSrc = lib[3563];
  assert(acxSrc.includes('function acx531Cure('), 'acx531Cure missing at LIB[3563]');
  assert(sbr.includes(acxSrc), 'Send Back Record must include rebuilt LIB[3563]');
  assert(gb.includes(lib[2494]) && gb.includes(lib[2495]) && gb.includes(lib[2508]), 'Gate Build must include rebuilt B7');
  assert(sbb.includes(lib[2946]) && sbb.includes(lib[2947]), 'Send Back Build must include rebuilt __b7R/__acxR');

  const code = `
    ${wnStub}
    ${rlStub}
    ${ri3Line}
    ${psBlock}
    ${nsgOnly}
    ${b7Src}
    ${lib[b7RIdx]}
    ${lib[impIdx].slice(lib[impIdx].indexOf('const __acxR='))}
    ${acxSrc}
    return { B7, nsgRefuse2024, bnsFacts2024, psGrades, __b7R, __acxR, acx531Cure, acx531Names, acx531Content, acx531Norm };
  `;
  return new Function('$', code)(dollarFn);
}

// Compile Assume Check Record's local copy of acx531Cure (up to acx531Apply)
function compileAcrAcx531Cure(wf, dollarFn) {
  const acrCode = getNode(wf, 'Assume Check Record').parameters.jsCode;
  const start = acrCode.indexOf('let __IN=null;function acx531Norm');
  const end = acrCode.indexOf('function acx531Apply');
  assert(start >= 0 && end > start, 'acx531Cure block not found in Assume Check Record');
  const src = acrCode.slice(start, end) + '\nreturn { acx531Cure, acx531Names, acx531Content, acx531Norm };';
  return new Function('$', src)(dollarFn);
}

function buildPromptsFromInitWithGuards(wf, rData, seats) {
  const igCode = getNode(wf, 'Init with Guards').parameters.jsCode;
  const roleStart = igCode.indexOf('const LAYER=');
  const buildEnd = igCode.indexOf('const PROVE=');
  assert(roleStart >= 0 && buildEnd > roleStart, 'Init with Guards builder slice failed');
  const fnCode = `
    const S = arguments[0];
    const R = arguments[1];
    const rcSection = "HELD CONCLUSIONS (LIVE RECORD -- stubbed for prompt test)";
    const TEXTAUTH = "TEXT AUTHORITY (stub)";
    const __PROVE9 = "PROVEN STRUCTURE (stub)";
    const __ORACLE9 = "THE ORACLE'S LAYER FORM (stub)";
    ${igCode.slice(roleStart, buildEnd)}
    return { build, GUARDHOLD, __DEF_R22 };
  `;
  return new Function(fnCode)(seats, rData);
}

function main() {
  const base = loadWf(BASE_PATH);
  const cand = loadWf(CAND_PATH);
  const passed = [];
  const check = (name, fn) => {
    fn();
    passed.push(name);
    console.log('PASS:', name);
  };

  // 0. Static & Diff Hygiene Checks
  check('diff_node_count_and_untouched_parity', () => {
    assert.strictEqual(cand.wf.nodes.length, 500);
    assert.strictEqual(JSON.stringify(cand.wf.connections), JSON.stringify(base.wf.connections));
    const changed = [];
    for (let i = 0; i < base.wf.nodes.length; i++) {
      if (JSON.stringify(base.wf.nodes[i]) !== JSON.stringify(cand.wf.nodes[i])) {
        changed.push(cand.wf.nodes[i].name);
      }
    }
    assert.deepStrictEqual(changed.sort(), [
      'Assume Check Record',
      'Fetch Drift Guards',
      'Init with Guards',
      'Resolve Seats',
      'Shared Library',
    ]);
  });

  check('diff_hygiene_no_emdash_no_G4905_no_personal_name', () => {
    const candParts = C.splitLib(getNode(cand.wf, 'Shared Library').parameters.jsCode);
    const baseParts = C.splitLib(getNode(base.wf, 'Shared Library').parameters.jsCode);
    for (const idx of [2494, 2495, 2508, 2946, 2947, 3563]) {
      assert(!candParts.lines[idx].includes('\u2014'), 'Raw U+2014 in LIB[' + idx + ']');
      assert(!/G4905|sunerchomai|cohabit/i.test(candParts.lines[idx]), 'Forbidden G4905 in LIB[' + idx + ']');
    }
    // Diff added lines on Init with Guards & Assume Check Record & Resolve Seats & Fetch Drift Guards
    for (const nName of ['Assume Check Record', 'Init with Guards', 'Resolve Seats']) {
      const bStr = getNode(base.wf, nName).parameters.jsCode;
      const cStr = getNode(cand.wf, nName).parameters.jsCode;
      const emBase = (bStr.match(/\u2014/g) || []).length;
      const emCand = (cStr.match(/\u2014/g) || []).length;
      assert.strictEqual(emCand, emBase, 'Added raw em-dash in ' + nName);
      assert(!/G4905|sunerchomai|cohabit/i.test(cStr), 'Forbidden G4905 wording found in ' + nName);
      assert(!/\b(?:eric|miller)\b/i.test(cStr), 'Operator personal name found in ' + nName);
    }
    // Check base LIB didn't get extra lines
    assert.strictEqual(candParts.lines.length, baseParts.lines.length);
  });

  // Load real Run 44939 data
  const el = JSON.parse(fs.readFileSync(path.join(RUN_DIR, 'debate_enforcer_log.json'), 'utf8'));
  const vq44939 = extractRun44939Vq(cand.wf);
  assert(vq44939.CHALLENGER.length > 5 && vq44939.DEFENDER.length > 5, 'Run 44939 vq empty');

  const facts44939 = [
    {
      side: 'CHALLENGER',
      n: 2,
      k: 1,
      fact: "Joseph's abstinence begins at Mary's announcement",
      both_not_stated: true,
    },
    {
      side: 'CHALLENGER',
      n: 6,
      k: 1,
      fact: 'Mary transmits the Davidic pedigree',
      both_not_stated: true,
    },
  ];
  const dollarWith44939 = makeDollar({
    'Assume Check Record': { acx: { m524: true, vq: vq44939, facts: facts44939 } },
  });
  const dollarNoAcr = makeDollar({});

  const baseEng = compileFromLib(base.wf, dollarWith44939);
  const candEng = compileFromLib(cand.wf, dollarWith44939);
  const candEngNoAcr = compileFromLib(cand.wf, dollarNoAcr);
  const baseAcr = compileAcrAcx531Cure(base.wf, dollarWith44939);
  const candAcr = compileAcrAcx531Cure(cand.wf, dollarWith44939);

  // 1. BUG-44939-1 Tests (Run 44939 minimax4 63954/63955/63984 + hydrogen 63950)
  check('bug_44939_1_minimax4_b7_vs_pkgnsg_replay', () => {
    const r54 = el.find(x => x.id === 63954);
    assert(r54, 'Missing row 63954');
    const preMinimaxVerdict = fs.readFileSync(path.join(RUN_DIR, 'drv_removed_0_minimax4.txt'), 'utf8');
    // Pre-gate T0 had Premise 2 UNEXHIBITED without Matthew 1:25; S4 added Matthew 1:25 into T1 (flagged_line in r54)
    const origClM = preMinimaxVerdict.match(/ORIGINAL:\s*(CHALLENGER CONCEDED LINKS:[\s\S]*?)\s*;\s*END\]/);
    const origAcM = r54.flagged_line.match(/ANSWER CHECK:\s*Matthew 1:25[^\n]*/);
    assert(origClM && origAcM, 'Could not extract pre-S4 CHALLENGER CONCEDED LINKS and ANSWER CHECK lines');
    const T0 = origClM[1] + '\n' + origAcM[0] + '\n';
    const T1 = r54.flagged_line + '\n';
    const R = {
      DR2: fs.readFileSync(path.join(RUN_DIR, 'challenger_r2.txt'), 'utf8'),
      CR3: fs.readFileSync(path.join(RUN_DIR, 'defender_r3.txt'), 'utf8'),
    };

    const bDiff = baseEng.B7.diff(T0, T1, R);
    const cDiff = candEng.B7.diff(T0, T1, R);
    assert.strictEqual(bDiff.length, 1);
    assert.strictEqual(cDiff.length, 1);
    assert.strictEqual(bDiff[0].key, 'E-B7|C|2');
    assert.strictEqual(cDiff[0].key, 'E-B7|C|2');

    // BEFORE (Rev 38): offered to drop Premise 2 from count, and chkTo accepted the bad spare -> pkgNSG collision
    assert(/without premise 2 counted UNEXHIBITED/.test(bDiff[0].why), 'Rev 38 offered sparing');
    const bPrompt = baseEng.__b7R({ b7: bDiff[0].b7 });
    assert(/without premise 2 counted UNEXHIBITED/.test(bPrompt));
    const minimaxBadReply = { ans: 'CHANGE', to: r54.response_line.replace(/^GATE:\s*G\d+\s*\|\|\s*CHANGE TO:\s*/i, ''), why: '' };
    const bCure = baseEng.B7.cure({ b7: bDiff[0].b7, gid: 'G2', sid: 'G2' }, minimaxBadReply, []);
    assert.strictEqual(bCure.status, 'CURED', 'Rev 38 B7.chkTo erroneously accepted sparing Premise 2');
    const nsgRefusal = candEng.nsgRefuse2024(minimaxBadReply.to, T1.split('\n')[0]);
    assert(nsgRefusal && /pkgNSG/.test(nsgRefusal), 'pkgNSG refuses sparing Premise 2');

    // AFTER (Rev 39): omits sparing option, warns pkgNSG lock, sets b7.nsgLocked=true, and B7.chkTo rejects sparing
    assert(!/without premise 2 counted UNEXHIBITED/.test(cDiff[0].why), 'Rev 39 must omit sparing option');
    assert(/locked in the count by E-ASSUME \(BOTH NOT STATED, pkgNSG\) and CANNOT be spared/.test(cDiff[0].why));
    assert.strictEqual(cDiff[0].b7.nsgLocked, true);

    const cPrompt = candEng.__b7R({ b7: cDiff[0].b7 });
    assert(!/without premise 2 counted UNEXHIBITED/.test(cPrompt), 'Rev 39 __b7R must omit sparing option');
    assert(/locked in the count by E-ASSUME \(BOTH NOT STATED, pkgNSG\) and CANNOT be spared/.test(cPrompt));

    const cCureBad = candEng.B7.cure({ b7: cDiff[0].b7, gid: 'G2', sid: 'G2' }, minimaxBadReply, []);
    assert.strictEqual(cCureBad.status, 'UNCURED', 'Rev 39 B7.chkTo must reject sparing locked Premise 2');
    assert(/pkgNSG/.test(cCureBad.why));

    // Valid cure 1: hydrogen 63950 ANSWER CHECK MISSES
    const r50 = el.find(x => x.id === 63950);
    const hydroTo = r50.response_line.split(' || ').slice(1).join(' || ').replace(/^CHANGE TO:\s*/i, '').trim();
    const hydroCure = candEng.B7.cure({ b7: cDiff[0].b7, gid: 'G5', sid: 'G5' }, { ans: 'CHANGE', to: hydroTo, why: '' }, []);
    assert.strictEqual(hydroCure.status, 'CURED', 'Valid ANSWER CHECK MISSES must cure');

    // Valid cure 2: KEEP Premise 2 UNEXHIBITED on Luke 1:34 only (without Matthew 1:25)
    const keepOtherLine = 'CHALLENGER CONCEDED LINKS: 2 -- Premise 2: UNEXHIBITED (assumed temporal fact) -- STEP: one interval from announcement to birth -- ASSUMES: Joseph\'s abstinence begins at Mary\'s announcement -- ROWS GIVE: "seeing I know not a man" (Luke 1:34) and "took unto him his wife:" (Matthew 1:24) -- [L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"; Premise 6: UNEXHIBITED -- STEP: Mary\'s bearing...';
    assert.strictEqual(candEng.nsgRefuse2024(keepOtherLine, T1.split('\n')[0]), null, 'Keeping Premise 2 UNEXHIBITED on Luke 1:34 passes pkgNSG');
    const keepOtherCure = candEng.B7.cure({ b7: cDiff[0].b7, gid: 'G2', sid: 'G2' }, { ans: 'CHANGE', to: keepOtherLine, why: '' }, []);
    assert.strictEqual(keepOtherCure.status, 'CURED', 'Keeping Premise 2 UNEXHIBITED on Luke 1:34 without Matthew 1:25 cures B7');

    // Valid cure 3: B7 KEEP quoting >=6 words of entry and >=6 words of MEANS
    const validB7Keep = {
      ans: 'KEEP',
      why: 'The premise quotes "two statements about knowing are made" while the press MEANS asserts "The birth ends the abstinence that Matthew narrates after the taking." and those two grounds differ.',
    };
    const keepDiffCure = candEng.B7.cure({ b7: cDiff[0].b7, gid: 'G2', sid: 'G2' }, validB7Keep, []);
    assert.strictEqual(keepDiffCure.status, 'CURED', 'Valid B7 KEEP with distinct grounds cures B7');
  });

  check('bug_44939_1_unlocked_and_missing_acr_safety', () => {
    // Negative control: unlocked CHALLENGER premise 3 keeps legacy behavior
    const unlockedB7 = { side: 'CHALLENGER', n: 3, refs: ['luke 1:35'], verses: 'Luke 1:35', round: 'DR', entry: '3. LINK 3 some premise text here for test', means: ['some press means wording here'] };
    const T0 = 'CHALLENGER CONCEDED LINKS: 0 -- none counted\nANSWER CHECK: Luke 1:35 -- [DR3] -- MEANS: "some press means wording here" -- ANSWER: "ok" -- MEETS\n';
    const T1 = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED -- Luke 1:35\nANSWER CHECK: Luke 1:35 -- [DR3] -- MEANS: "some press means wording here" -- ANSWER: "ok" -- MEETS\n';
    const uDiff = candEng.B7.diff(T0, T1, {});
    assert.strictEqual(uDiff.length, 1);
    assert(!/CANNOT be spared/.test(uDiff[0].why), 'Unlocked premise must not warn pkgNSG lock');
    assert.strictEqual(uDiff[0].b7.nsgLocked, undefined);
    const uPrompt = candEng.__b7R({ b7: unlockedB7 });
    assert(/without premise 3 counted UNEXHIBITED/.test(uPrompt));
    const uCure = candEng.B7.cure({ b7: unlockedB7 }, { ans: 'CHANGE', to: 'CHALLENGER CONCEDED LINKS: 0 -- none counted', why: '' }, []);
    assert.strictEqual(uCure.status, 'CURED');

    // Missing Assume Check Record safety (simulating Judge Enforcer Build / Child without ACR)
    const noAcrDiff = candEngNoAcr.B7.diff(T0, T1, {});
    assert.strictEqual(noAcrDiff.length, 1);
    const noAcrCure = candEngNoAcr.B7.cure({ b7: { side: 'CHALLENGER', n: 2, refs: ['matthew 1:25'], verses: 'Matthew 1:25', round: 'DR' } }, { ans: 'CHANGE', to: 'CHALLENGER CONCEDED LINKS: 0 -- none counted', why: '' }, []);
    assert.strictEqual(noAcrCure.status, 'CURED');
    const noAcrPrompt = candEngNoAcr.__b7R({ b7: { side: 'CHALLENGER', n: 2, refs: ['matthew 1:25'], verses: 'Matthew 1:25', round: 'DR' } });
    assert(/without premise 2 counted UNEXHIBITED/.test(noAcrPrompt));
  });

  // 2. BUG-44939-2 Tests (Run 44939 qwen4max 63944, glm54 64031, glm54 64032 + symmetric Defender/Challenger controls)
  check('bug_44939_2_run_44939_nonresponsive_keep_blocked', () => {
    const parseSb = (respLine) => {
      const m = respLine.match(/\|\|\s*(KEEP|CHANGE(?:\s+TO)?)\s*\|\|\s*([\s\S]*)$/i);
      return { ans: m[1].toUpperCase(), why: m[2] };
    };
    const itemP2 = { acx: { side: 'CHALLENGER', n: 2, fact: facts44939[0].fact, r2: false } };
    const itemP6 = { acx: { side: 'CHALLENGER', n: 6, fact: facts44939[1].fact, r2: false } };

    // qwen4max 63944 (prose-wrapped quote around "seeing I know not a man")
    const r63944 = el.find(x => x.id === 63944);
    const a63944 = parseSb(r63944.response_line);
    assert.strictEqual(baseEng.acx531Cure(itemP2, a63944).status, 'CURED', 'Rev 38 erroneously CURED 63944');
    assert.strictEqual(candEng.acx531Cure(itemP2, a63944).status, 'UNCURED', 'Rev 39 SL must UNCURE 63944');
    assert.strictEqual(candAcr.acx531Cure(itemP2, a63944).status, 'UNCURED', 'Rev 39 ACR must UNCURE 63944');

    // glm54 64031 (Premise 2: quotes Luke 1:34/1:31/Matt 1:25 lacking Joseph/Mary)
    const r64031 = el.find(x => x.id === 64031);
    const a64031 = parseSb(r64031.response_line);
    assert.strictEqual(baseEng.acx531Cure(itemP2, a64031).status, 'CURED', 'Rev 38 erroneously CURED 64031');
    assert.strictEqual(candEng.acx531Cure(itemP2, a64031).status, 'UNCURED', 'Rev 39 SL must UNCURE 64031');
    assert.strictEqual(candAcr.acx531Cure(itemP2, a64031).status, 'UNCURED', 'Rev 39 ACR must UNCURE 64031');

    // glm54 64032 (Premise 6: quotes Luke 1:27 first clause only, omits Mary)
    const r64032 = el.find(x => x.id === 64032);
    const a64032 = parseSb(r64032.response_line);
    assert.strictEqual(baseEng.acx531Cure(itemP6, a64032).status, 'CURED', 'Rev 38 erroneously CURED 64032');
    assert.strictEqual(candEng.acx531Cure(itemP6, a64032).status, 'UNCURED', 'Rev 39 SL must UNCURE 64032');
    assert.strictEqual(candAcr.acx531Cure(itemP6, a64032).status, 'UNCURED', 'Rev 39 ACR must UNCURE 64032');

    // Adversarial variant of 64032: full Luke 1:27 quote with semicolon separating David from Mary
    const fullLuke127 = {
      ans: 'KEEP',
      why: 'The challenger quotes [L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary." which stays UNCURED.',
    };
    assert.strictEqual(candEng.acx531Cure(itemP6, fullLuke127).status, 'UNCURED', 'Semicolon-separated clause must fail nm>=2 clause check');
    assert.strictEqual(candAcr.acx531Cure(itemP6, fullLuke127).status, 'UNCURED');
    assert(/scattered across separate clauses/.test(candEng.acx531Cure(itemP6, fullLuke127).why));
  });

  check('bug_44939_2_symmetric_defender_and_positive_controls', () => {
    // Symmetric Defender negative controls
    const defFact2 = { acx: { side: 'DEFENDER', n: 3, fact: "Mary is of David's house", r2: false } };
    const defProse = { ans: 'KEEP', why: 'Look at "Luke 1:27 says To a virgin espoused to a man whose name was Joseph of the house of David and Mary"' };
    const defFull127 = { ans: 'KEEP', why: 'Quoted: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary."' };
    assert.strictEqual(candEng.acx531Cure(defFact2, defProse).status, 'UNCURED');
    assert.strictEqual(candEng.acx531Cure(defFact2, defFull127).status, 'UNCURED');
    assert.strictEqual(candAcr.acx531Cure(defFact2, defFull127).status, 'UNCURED');

    // nm === 1 missing content word (DEFENDER)
    const defFact1 = { acx: { side: 'DEFENDER', n: 1, fact: 'Joseph departed immediately into Egypt', r2: false } };
    const defMissCw = { ans: 'KEEP', why: 'Quoted: "Joseph, thou son of David, fear not to take unto thee Mary thy wife"' };
    assert.strictEqual(candEng.acx531Cure(defFact1, defMissCw).status, 'UNCURED');
    assert.strictEqual(candAcr.acx531Cure(defFact1, defMissCw).status, 'UNCURED');

    // nm === 0 missing content words (<2) (CHALLENGER)
    const chalFact0 = { acx: { side: 'CHALLENGER', n: 4, fact: 'eternal priesthood requires unblemished genealogy', r2: false } };
    const chalMiss0 = { ans: 'KEEP', why: 'Quoted: "How shall this be, seeing I know not a man?"' };
    assert.strictEqual(candEng.acx531Cure(chalFact0, chalMiss0).status, 'UNCURED');

    // POSITIVE CONTROL 1: nm >= 2 same-clause match WITH -ic stem fallback (davidic -> david) & ASCII ellipsis "..." on DEFENDER
    const defPosStem = { acx: { side: 'DEFENDER', n: 2, fact: 'Joseph is of the Davidic house', r2: false } };
    const defKeepEll = { ans: 'KEEP', why: '[L1] Matthew 1:20 "Joseph, thou son of David... Mary thy wife"' };
    assert.strictEqual(candEng.acx531Cure(defPosStem, defKeepEll).status, 'CURED', 'Defender same-clause -ic stem + ellipsis must CURE');
    assert.strictEqual(candAcr.acx531Cure(defPosStem, defKeepEll).status, 'CURED');

    // POSITIVE CONTROL 2: nm >= 2 with Unicode ellipsis U+2026 on CHALLENGER
    const chalPosUni = { acx: { side: 'CHALLENGER', n: 5, fact: 'Mary was espoused to Joseph', r2: false } };
    const chalKeepUni = { ans: 'KEEP', why: '[L1] Matthew 1:18 "his mother Mary was espoused to Joseph"' };
    const acxCustom = makeDollar({
      'Assume Check Record': {
        acx: {
          m524: true,
          vq: {
            DEFENDER: vq44939.DEFENDER,
            CHALLENGER: vq44939.CHALLENGER.concat(['When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.']),
          },
          facts: facts44939,
        },
      },
    });
    const customEng = compileFromLib(cand.wf, acxCustom);
    const customAcr = compileAcrAcx531Cure(cand.wf, acxCustom);
    assert.strictEqual(customEng.acx531Cure(chalPosUni, { ans: 'KEEP', why: '[L1] Matthew 1:18 "mother Mary was espoused to Joseph' + String.fromCharCode(0x2026) + 'before they came together"' }).status, 'CURED');
    assert.strictEqual(customAcr.acx531Cure(chalPosUni, chalKeepUni).status, 'CURED');

    // POSITIVE CONTROL 3: nm === 1 with >=1 content word (CHALLENGER)
    const chalPos1 = { acx: { side: 'CHALLENGER', n: 3, fact: 'Joseph took his wife', r2: false } };
    assert.strictEqual(candEng.acx531Cure(chalPos1, { ans: 'KEEP', why: '[L1] Matthew 1:24 "and took unto him his wife"' }).status, 'UNCURED', 'Missing Joseph name must fail');
    assert.strictEqual(customEng.acx531Cure(chalPos1, { ans: 'KEEP', why: '[L1] Matthew 1:24 "Then Joseph being raised from sleep' + String.fromCharCode(0x2026) + 'took unto him his wife"' }).status, 'CURED');

    // POSITIVE CONTROL 4: nm === 0 with >=2 content words (DEFENDER)
    const defPos0 = { acx: { side: 'DEFENDER', n: 4, fact: 'firstborn brought forth', r2: false } };
    assert.strictEqual(candEng.acx531Cure(defPos0, { ans: 'KEEP', why: '[L1] Matthew 1:25 "knew her not till she had brought forth her firstborn son"' }).status, 'CURED');

    // Adversarial B1a/B1b controls (ellipsis vs raw KJV clause boundaries, testing both LIB[3563] and Assume Check Record)
    // ADV_E1: legitimate single-clause ASCII "..." quote must CURE even with names across "..."
    const advE1Fact = { acx: { side: 'DEFENDER', n: 5, fact: 'Joseph takes Mary his wife', r2: false } };
    const advE1Keep = { ans: 'KEEP', why: '[L1] Matthew 1:20 "Joseph, thou son of David... fear not to take unto thee Mary thy wife"' };
    assert.strictEqual(candEng.acx531Cure(advE1Fact, advE1Keep).status, 'CURED', 'ADV_E1 SL single-clause ASCII ... must CURE');
    assert.strictEqual(candAcr.acx531Cure(advE1Fact, advE1Keep).status, 'CURED', 'ADV_E1 ACR single-clause ASCII ... must CURE');

    // ADV_E2: Unicode U+2026 (or ASCII ...) bridging a real KJV semicolon in Luke 1:27 must UNCURE (blocked by raw KJV clause check)
    const advE2Fact = { acx: { side: 'CHALLENGER', n: 6, fact: facts44939[1].fact, r2: false } };
    const advE2UniKeep = { ans: 'KEEP', why: '[L1] Luke 1:27 "of the house of David' + String.fromCharCode(0x2026) + ' and the virgin\'s name [was] Mary"' };
    const advE2AscKeep = { ans: 'KEEP', why: '[L1] Luke 1:27 "of the house of David... and the virgin\'s name [was] Mary"' };
    assert.strictEqual(candEng.acx531Cure(advE2Fact, advE2UniKeep).status, 'UNCURED', 'ADV_E2 SL U+2026 bridging Luke 1:27 semicolon must UNCURE');
    assert.strictEqual(candAcr.acx531Cure(advE2Fact, advE2UniKeep).status, 'UNCURED', 'ADV_E2 ACR U+2026 bridging Luke 1:27 semicolon must UNCURE');
    assert.strictEqual(candEng.acx531Cure(advE2Fact, advE2AscKeep).status, 'UNCURED', 'ADV_E2 SL ASCII ... bridging Luke 1:27 semicolon must UNCURE');
    assert.strictEqual(candAcr.acx531Cure(advE2Fact, advE2AscKeep).status, 'UNCURED', 'ADV_E2 ACR ASCII ... bridging Luke 1:27 semicolon must UNCURE');

    // Prompt check for __acxR
    const acxPrompt = candEng.__acxR({ acx: { side: 'CHALLENGER', n: 2, fact: facts44939[0].fact, r2: false } });
    assert(/KEEP only if a quoted verse \(or clause\)/.test(acxPrompt));
    assert(/UNCURED/.test(acxPrompt));
  });

  // 3. DG-57 Fetch Drift Guards URL & Resolve Seats filter test
  check('dg57_fetch_url_and_resolve_seats_54_to_58_filter', () => {
    const fdg = getNode(cand.wf, 'Fetch Drift Guards');
    assert(fdg.parameters.url.includes('select=rule_num,subject,rule,anchor_verses,priority,always_inject,compaction_read&order=rule_num.asc'));

    const rs = getNode(cand.wf, 'Resolve Seats').parameters.jsCode;
    const m = rs.match(/const guards=g\.filter\(([^;]+)\);/);
    assert(m, 'guards filter not found in Resolve Seats');
    assert(m[1].includes('x.compaction_read===true'), 'compaction_read===true missing in Resolve Seats');

    const filterFn = new Function('g', 'return g.filter(' + m[1] + ');');
    // Build synthetic guards mimicking 54 active + [14,15,22,57] HIGH compaction_read + 1 HIGH non-compaction control
    const synth = [];
    for (let i = 1; i <= 54; i++) synth.push({ rule_num: i <= 12 ? i : 100 + i, priority: i <= 12 ? 'HIGH' : 'CRITICAL', always_inject: false, compaction_read: false });
    for (const rn of [14, 15, 22, 57]) synth.push({ rule_num: rn, priority: 'HIGH', always_inject: false, compaction_read: true });
    synth.push({ rule_num: 99, priority: 'HIGH', always_inject: false, compaction_read: false });

    const out = filterFn(synth);
    assert.strictEqual(out.length, 58, 'Expected 54 -> 58 injected guards');
    for (const rn of [14, 15, 22, 57]) {
      assert(out.some(x => x.rule_num === rn), 'DG-' + rn + ' missing from injected set');
    }
    assert(!out.some(x => x.rule_num === 99), 'Non-compaction HIGH guard should remain excluded');
  });

  // 4. Init with Guards Oracle-Only Served-Sight & Close Retention test (and zero G4905)
  check('init_with_guards_oracle_only_and_g4905_held', () => {
    const fakeSeats = { dpos: 'biological Davidic father', cpos: 'no biological father' };
    const fakeR = { gt: '\nACTIVE DRIFT GUARDS...\nDG-57...', tt: '' };
    const { build } = buildPromptsFromInitWithGuards(cand.wf, fakeR, fakeSeats);

    const oracleDef = build('DEFENDER', { profile: 'oracle' }, fakeSeats.dpos);
    const oracleChal = build('CHALLENGER', { profile: 'oracle' }, fakeSeats.cpos);
    const stdDef = build('DEFENDER', { profile: 'standard' }, fakeSeats.dpos);
    const stdChal = build('CHALLENGER', { profile: 'standard' }, fakeSeats.cpos);

    for (const op of [oracleDef, oracleChal]) {
      assert(op.includes('SERVED SIGHT DEPLOYMENT'));
      assert(op.includes('whenever a served sight covers a verse pressed against you, lay the rows of that served sight that bear on the pressed verse in your link round answer and keep them in your close'));
      assert(!op.includes('lay every verse named in that served sight'));
      assert(op.includes('Sight 24'));
      assert(op.includes('H5959') && op.includes('H1330'));
      assert(op.includes('Isaiah 7:16') && op.includes('Isaiah 8:3-4'));
      assert(op.includes('Luke 1:15') && op.includes('Sight 1825') && op.includes('Galatians 4:29') && op.includes('Acts 10:38'));
      assert(op.includes("Sight 1826 (The Promised Sons ... the Angel's 'Also' at Luke 1:36)") && op.includes('Luke 1:36-37'));
      assert(!/G4905|sunerchomai|cohabit/i.test(op), 'G4905 wording must be held per WALL-14059 D(2)');
    }
    assert(oracleDef.includes('CLOSE WITNESS RETENTION'));
    assert(!oracleChal.includes('CLOSE WITNESS RETENTION'), '__DEF_R22 must stay DEFENDER-only');

    for (const sp of [stdDef, stdChal]) {
      assert(!sp.includes('SERVED SIGHT DEPLOYMENT'), 'Non-Oracle must not get SERVED SIGHT DEPLOYMENT');
      assert(!sp.includes('CLOSE WITNESS RETENTION'), 'Non-Oracle must not get CLOSE WITNESS RETENTION');
      assert(!sp.includes('Sight 24') && !sp.includes('Sight 1825') && !sp.includes('Sight 1826'));
    }
  });

  console.log('\nALL REV39 VERIFICATION TESTS PASSED (' + passed.length + '/' + passed.length + ').');
}

main();
