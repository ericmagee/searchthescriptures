#!/usr/bin/env node
/**
 * Comprehensive Offline VM Replay & Adversarial Verification Suite for REV44-BUGFIXES-OFFLINE-CANDIDATE.
 * Executes real compiled node jsCode and rebuilt Shared Library stubs from
 * candidate/rev44_bugfixes/wf_main_rev44_bugfixes.json vs live_snapshots/wf_main_rev43_readback.json.
 * Strictly offline (zero live n8n/DB writes).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev43_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev44_bugfixes.json');
const BUG45137_CAND_PATH = path.join(ROOT, 'candidate', 'rev43_bug45137_3', 'wf_main_rev43_bug45137_3_candidate.json');

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const bug45137Wf = JSON.parse(fs.readFileSync(BUG45137_CAND_PATH, 'utf8'));

function getNodeCode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  if (!n || !n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}

const baseLibRaw = getNodeCode(baseWf, 'Shared Library');
const candLibRaw = getNodeCode(candWf, 'Shared Library');
const baseParts = C.splitLib(baseLibRaw);
const candParts = C.splitLib(candLibRaw);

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

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8').replace(/\r\n/g, '\n');
}

// ============================================================================
// SUITE 0: Structural Integrity, Compile Checks & REV43-BUG45137-3 Parity
// ============================================================================
console.log('=== Suite 0: Structural Integrity, Compile & REV43-BUG45137-3 Bundle Parity ===');
{
  check('S0 508 nodes preserved', candWf.nodes.length === 508 && baseWf.nodes.length === 508);
  check('S0 connections byte-identical', JSON.stringify(candWf.connections) === JSON.stringify(baseWf.connections));
  check('S0 LIB line count unchanged (3953)', candParts.lines.length === 3953 && baseParts.lines.length === 3953);

  const libDiffs = [];
  for (let i = 0; i < baseParts.lines.length; i++) {
    if (baseParts.lines[i] !== candParts.lines[i]) libDiffs.push(i);
  }
  check('S0 Only LIB[1366, 1368, 1477, 1562] changed', JSON.stringify(libDiffs) === '[1366,1368,1477,1562]', JSON.stringify(libDiffs));

  check('S0 Close Enforcer Record identical to graded REV43-BUG45137-3',
    getNodeCode(candWf, 'Close Enforcer Record') === getNodeCode(bug45137Wf, 'Close Enforcer Record'));
  check('S0 Judge Contradiction Record identical to graded REV43-BUG45137-3',
    getNodeCode(candWf, 'Judge Contradiction Record') === getNodeCode(bug45137Wf, 'Judge Contradiction Record'));

  // Compile all modified nodes & rebuilt Shared Library stubs via vm.Script (async n8n Code node wrapper)
  const childWf = JSON.parse(fs.readFileSync(path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json'), 'utf8'));
  const nodesToCompile = [
    'Init with Guards', 'D2 Build', 'D3 Build', 'Build Save Body',
    'Close Enforcer Record', 'Judge Contradiction Record',
    'Cure Check', 'Panel Cure Check', 'Gate Build', 'Gate Record', 'Late Gate Build',
    'Alternate Merge 1', 'Alternate Merge Seat', 'Alt Gate Build', 'Alt Gate Record', 'Alt Late Gate Build',
  ];
  for (const nm of nodesToCompile) {
    let ok = true, err = '';
    try {
      new vm.Script(`(async function(){\n${getNodeCode(candWf, nm)}\n})()`, { filename: nm });
    } catch (e) {
      ok = false; err = e.message;
    }
    check(`S0 vm.Script compile (Main): ${nm}`, ok, err);
  }
  for (const nm of ['R2 Alternate Merge', 'R2 Alternate Merge Seat', 'R2 Alt Gate Build', 'R2 Alt Gate Record', 'R2 Alt Late Gate Build']) {
    let ok = true, err = '';
    try {
      const n = childWf.nodes.find(x => x.name === nm);
      new vm.Script(`(async function(){\n${n.parameters.jsCode}\n})()`, { filename: 'Child:' + nm });
      const rebuilt = C.rebuild(candParts.lines, candParts.map[nm]);
      new vm.Script(`(async function(){\n${rebuilt}\n})()`, { filename: 'ChildMap:' + nm });
    } catch (e) {
      ok = false; err = e.message;
    }
    check(`S0 vm.Script compile (Child + MAP): ${nm}`, ok, err);
  }

  // Ensure BUG-45417-2 was split out cleanly (LIB[1477] 6.4e-4 untouched vs Base)
  const b1477_c5 = baseParts.lines[1477].includes("if(!/(?:Commitment\\s+5|left\\s+unanswered)/i.test(__bd))continue;");
  const c1477_c5 = candParts.lines[1477].includes("if(!/(?:Commitment\\s+5|left\\s+unanswered)/i.test(__bd))continue;");
  check('S0 BUG-45417-2 (6.4e-4) excluded from rev44_bugfixes per #1355', b1477_c5 && c1477_c5);
}

// ============================================================================
// SUITE 1: BUG-45417-1 (LIB[1562] __kcnt Side-Tag Matching)
// ============================================================================
console.log('=== Suite 1: BUG-45417-1 (LIB[1562] __kcnt Side-Aware Matching) ===');
{
  const buildKcntRunner = (libParts) => {
    const refpCode = C.rebuild(libParts.lines, libParts.map['REFP']);
    const line1562 = libParts.lines[1562];
    const startIdx = line1562.indexOf('const __kcnt=');
    const body = line1562.slice(startIdx).replace(/try\{rk\+=__kcnt\(R\.rp,s,seat\);\}catch\(e\)\{\}\s*\/\* pkgACT ASK 274 \*\/\s*$/, '');
    return vm.runInNewContext(
      `(function(){
        ${refpCode}
        const cureSafe=s=>String(s).replace(/[\\r\\n]+/g,' ').replace(/\\[/g,'(').replace(/\\]/g,')');
        ${body}
        return __kcnt;
      })()`,
      { console }
    );
  };
  const kcntBase = buildKcntRunner(baseParts);
  const kcntCand = buildKcntRunner(candParts);

  // Replay Run 45417 minimax4 1336: #67872 (Deuteronomy 22:21 [CR3]) + #67874 (Galatians 4:29 [DR3])
  const elog45417 = JSON.parse(readText('inputs/run_45417_enforcer_log.json'));
  const m857 = elog45417.find(r => r.id === 67857);
  const s16Line = String(m857.full_reply).split('\n').find(l => /SENDBACK:\s*S16\b/.test(l)).split(' || ')[1].replace(/^CHANGE TO:\s*/i, '');
  const s18Line = String(m857.full_reply).split('\n').find(l => /SENDBACK:\s*S18\b/.test(l)).split(' || ')[1].split('CHANGE TO: ')[1];

  const origDeut = 'ANSWER CHECK: Deuteronomy 22:21 -- [CR3] -- MEANS: "a betrothed woman..." -- ANSWER: "misses" -- MISSES';
  const origGal = 'ANSWER CHECK: Galatians 4:29 -- [DR3] -- MEANS: "the Spirit-phrase..." -- ANSWER: "misses" -- FAILS';
  const S0_replay = [
    s16Line,
    s18Line,
    'RULING -- Challenger Premise 3 -- UNEXHIBITED',
    'NAMED BY: “Deuteronomy 22:21 gives the law\'s matter for a betrothed damsel found with a child.” ((DR3))',
    'RULING -- Challenger Premise 5 -- UNEXHIBITED',
    'NAMED BY: “(L1) Galatians 4:29: ‘he that was born after the Spirit.’” ((DR3))',
  ].join('\n');
  const rp_replay = [
    [origDeut, s16Line, 'S16'],
    [origGal, s18Line, 'S18'],
  ];

  const outBase = kcntBase(rp_replay, S0_replay, 'minimax4');
  const outCand = kcntCand(rp_replay, S0_replay, 'minimax4');

  check('S1 Baseline reproduces false cross-side #67897 (Challenger Premise 3 on Defender Deut 22:21)',
    outBase.includes('Challenger Premise 3') && outBase.includes('Deuteronomy 22:21'));
  check('S1 Candidate eliminates false cross-side #67897 (Challenger Premise 3 on Defender Deut 22:21)',
    !outCand.includes('Challenger Premise 3'), outCand);
  check('S1 Candidate retains legitimate same-side #67898 (Challenger Premise 5 on Challenger Gal 4:29)',
    outCand.includes('Challenger Premise 5') && outCand.includes('Galatians 4:29'), outCand);

  // Adversarial Dual-Side Control per WALL-14339 C3 (#1355): SAME verse on BOTH Defender and Challenger sides!
  const dualOrigDef = 'ANSWER CHECK: Deuteronomy 22:21 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES';
  const dualNewDef = 'ANSWER CHECK: Deuteronomy 22:21 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS';
  const dualStillCh = 'ANSWER CHECK: Deuteronomy 22:21 -- [DR3] -- MEANS: "p" -- ANSWER: "q" -- FAILS';
  const S0_dual = [
    dualNewDef,
    dualStillCh,
    'RULING -- Defender Premise 3 -- UNEXHIBITED',
    'NAMED BY: "Deuteronomy 22:21 law for betrothed virgin" ([CR3])',
    'RULING -- Challenger Premise 3 -- UNEXHIBITED',
    'NAMED BY: "Deuteronomy 22:21 stoning sentence" ([DR3])',
  ].join('\n');
  const outDual = kcntCand([[dualOrigDef, dualNewDef, 'S16']], S0_dual, 'minimax4');
  check('S1 Adversarial Dual-Side: flags ONLY Defender Premise 3, never Challenger Premise 3',
    outDual.includes('Defender Premise 3') && !outDual.includes('Challenger Premise 3'), outDual);

  // Adversarial Reverse Dual-Side: DR3 flips MEETS while CR3 stays FAILS
  const dualOrigCh = 'ANSWER CHECK: Deuteronomy 22:21 -- [DR3] -- MEANS: "p" -- ANSWER: "q" -- FAILS';
  const dualNewCh = 'ANSWER CHECK: Deuteronomy 22:21 -- [DR3] -- MEANS: "p" -- ANSWER: "q" -- MEETS';
  const dualStillDef = 'ANSWER CHECK: Deuteronomy 22:21 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES';
  const S0_dualRev = [
    dualStillDef,
    dualNewCh,
    'RULING -- Defender Premise 3 -- UNEXHIBITED',
    'NAMED BY: "Deuteronomy 22:21 law for betrothed virgin" ([CR3])',
    'RULING -- Challenger Premise 3 -- UNEXHIBITED',
    'NAMED BY: "Deuteronomy 22:21 stoning sentence" ([DR3])',
  ].join('\n');
  const outDualRev = kcntCand([[dualOrigCh, dualNewCh, 'S18']], S0_dualRev, 'minimax4');
  check('S1 Adversarial Dual-Side Reverse: flags ONLY Challenger Premise 3, never Defender Premise 3',
    outDualRev.includes('Challenger Premise 3') && !outDualRev.includes('Defender Premise 3'), outDualRev);

  // Collision flip side check: D5 vs C5 DEFENDER LINK BROKEN -> UNDERDETERMINED
  const S0_colSide = [
    'D5 vs C5 (Matthew 1:18): UNDERDETERMINED',
    'RULING -- Defender Premise 1 -- UNEXHIBITED',
    'NAMED BY: "Matthew 1:18 clause" ([CR3])',
    'RULING -- Challenger Premise 1 -- UNEXHIBITED',
    'NAMED BY: "Matthew 1:18 clause" ([DR3])',
  ].join('\n');
  const outCol = kcntCand([['D5 vs C5 (Matthew 1:18): DEFENDER LINK BROKEN', 'D5 vs C5 (Matthew 1:18): UNDERDETERMINED', 'S1']], S0_colSide, 'minimax4');
  check('S1 Collision side check: DEFENDER break flip flags Defender Premise 1 only',
    outCol.includes('Defender Premise 1') && !outCol.includes('Challenger Premise 1'), outCol);
}

// ============================================================================
// SUITE 2: BUG-45417-3 (pkgRCD 6.4e-6 APPLIED prose + LIB[1366] cureRecompute)
// ============================================================================
console.log('=== Suite 2: BUG-45417-3 (pkgRCD 6.4e-6 + cureRecompute LIB[1366]) ===');
{
  const buildRcFixHarness = (libParts) => {
    const grSrc = C.rebuild(libParts.lines, libParts.map['Gate Record']);
    const preFn = grSrc.slice(0, grSrc.indexOf('function sbApply2024('));
    const oneNrmLine = libParts.lines[1403].slice(libParts.lines[1403].indexOf('const one='));
    const buildLine = libParts.lines[1451];
    const rcdBlock = libParts.lines.slice(1469, 1478).join('\n');
    return vm.runInNewContext(
      `(function(){
        ${preFn}
        return function(rawText, initMap){
          const text = cureJText(rawText, true);
          const lines = text.split('\\n');
          ${oneNrmLine}
          const map = new Map(initMap);
          ${buildLine}
          ${rcdBlock}
          return build(map);
        };
      })()`,
      { console }
    );
  };
  const rcFixBase = buildRcFixHarness(baseParts);
  const rcFixCand = buildRcFixHarness(candParts);

  // Replay Run 45417 minimax4 1336: pre-sendback cards where G4 moved 4 -> 1 (Premise 1, 2, 4 spared), G6 Keystone STANDS, S19/S21 UNDERDETERMINED
  const j45417 = JSON.parse(readText('inputs/run_45417_judgments.json'));
  const mmRaw = String(j45417.find(x => x.judge_seat === 'minimax4').verdict_raw);
  const mmObj = JSON.parse(mmRaw.slice(0, mmRaw.indexOf('\n[AUDIT')));
  const mmPre = String(mmObj.reasoning)
    .replace(/^CONCEDED LINKS:.*$/m, 'CONCEDED LINKS: 4 -- Premises 1, 2, 3 and 4 UNEXHIBITED.')
    .replace(/^KEYSTONE: D5 -- STANDS.*$/m, 'KEYSTONE: D5 -- BROKEN -- LINK 5 broken.')
    .replace(/^(D4 vs C5 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^(D5 vs C5 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^RULING -- Premise 1 \(LINK 5\) -- SPARED.*$/m, 'RULING -- Premise 1 (LINK 5) -- UNEXHIBITED')
    .replace(/^RULING -- Premise 2 \(LINK 4\) -- SPARED.*$/m, 'RULING -- Premise 2 (LINK 4) -- UNEXHIBITED')
    .replace(/^RULING -- Premise 4 \(LINK 2\) -- SPARED.*$/m, 'RULING -- Premise 4 (LINK 2) -- UNEXHIBITED')
    .replace(/^RULING -- D4 vs C5 -- UNDERDETERMINED.*$/m, 'RULING -- D4 vs C5 -- DEFENDER LINK BROKEN')
    .replace(/^RULING -- D5 vs C5 -- UNDERDETERMINED.*$/m, 'RULING -- D5 vs C5 -- DEFENDER LINK BROKEN')
    .replace(/^RULING -- Keystone D5 -- STANDS.*$/m, 'RULING -- Keystone D5 -- BROKEN')
    .replace('the collision grades D5 BROKEN; so STANDS.', 'the collision grades D5 BROKEN; so BROKEN.')
    .replace("so SPARED.", "so UNEXHIBITED.");

  const mmOrigLines = mmObj.reasoning.split('\n');
  const mmMap = new Map();
  mmMap.set('CONCEDED LINKS: 4 -- Premises 1, 2, 3 and 4 UNEXHIBITED.', { sid: 'G4', to: mmOrigLines.find(l => l.startsWith('CONCEDED LINKS:')), over: [] });
  mmMap.set('KEYSTONE: D5 -- BROKEN -- LINK 5 broken.', { sid: 'G6', to: mmOrigLines.find(l => l.startsWith('KEYSTONE: D5')), over: [] });
  const d4Line = mmOrigLines.find(l => l.startsWith('D4 vs C5 '));
  const d5Line = mmOrigLines.find(l => l.startsWith('D5 vs C5 '));
  mmMap.set(d4Line.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S19', to: d4Line, over: [] });
  mmMap.set(d5Line.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S21', to: d5Line, over: [] });

  const mmOutBase = rcFixBase(mmPre, mmMap);
  const mmOutCand = rcFixCand(mmPre, mmMap);
  check('S2 minimax4 Replay: baseline left contradictory pre-semicolon APPLIED prose ("my count includes LINK 5... D5 BROKEN")',
    mmOutBase.includes('my count includes LINK 5 through Premise 1 and the collision grades D5 BROKEN; so STANDS.'));
  check('S2 minimax4 Replay: candidate clears contradictory pre-semicolon prose on Keystone & Premises',
    !mmOutCand.includes('my count includes LINK 5') &&
    !mmOutCand.includes("not the pressed") &&
    !mmOutCand.includes("not Christ's descent") &&
    !mmOutCand.includes('without a row giving that fact') &&
    mmOutCand.includes('updated to STANDS') &&
    mmOutCand.includes('; so STANDS.'),
    mmOutCand.slice(mmOutCand.indexOf('RULING -- Keystone D5'), mmOutCand.indexOf('RULING -- Keystone D5') + 350));
  check('S2 minimax4 Negative: unchanged Premise 3 and Challenger Premise 1..3 keep original APPLIED text',
    mmOutCand.includes('neither applies Deuteronomy 22:21 to Mary nor answers Matthew 1:20') &&
    mmOutCand.includes('the rows show taking, naming, and a Davidic husband'));

  // Replay Run 45417 grok 1337 R61/R65 (non-EOL "so the answer FAILS and the premise is UNEXHIBITED.")
  const gkRaw = String(j45417.find(x => x.judge_seat === 'grok').verdict_raw);
  const gkObj = JSON.parse(gkRaw.slice(0, gkRaw.indexOf('\n[AUDIT')));
  const gkLines = gkObj.reasoning.split('\n');
  const gkPre = gkObj.reasoning
    .replace(/^CHALLENGER CONCEDED LINKS:.*$/m, 'CHALLENGER CONCEDED LINKS: 4 -- Premises 1, 3, 5, 6 UNEXHIBITED.')
    .replace(/^RULING -- Premise 5 against the challenger -- SPARED.*$/m, 'RULING -- Premise 5 against the challenger -- UNEXHIBITED');
  const gkMap = new Map();
  gkMap.set('CHALLENGER CONCEDED LINKS: 4 -- Premises 1, 3, 5, 6 UNEXHIBITED.', { sid: 'G4', to: gkLines.find(l => l.startsWith('CHALLENGER CONCEDED LINKS:')), over: [] });

  const gkOutBase = rcFixBase(gkPre, gkMap);
  const gkOutCand = rcFixCand(gkPre, gkMap);
  check('S2 grok 1337 L60/L64 Baseline missed non-EOL APPLIED phrase',
    gkOutBase.includes('RULING -- Premise 5 against the challenger -- SPARED') &&
    gkOutBase.includes('so the answer FAILS and the premise is UNEXHIBITED.'));
  check('S2 grok 1337 L60/L64 Candidate updates APPLIED cleanly to ; so SPARED.',
    gkOutCand.includes('RULING -- Premise 5 against the challenger -- SPARED') &&
    !gkOutCand.includes('so the answer FAILS and the premise is UNEXHIBITED.') &&
    gkOutCand.includes('Premise 5 against the challenger updated to SPARED') &&
    gkOutCand.includes('; so SPARED.'),
    gkOutCand.slice(gkOutCand.indexOf('RULING -- Premise 5'), gkOutCand.indexOf('RULING -- Premise 5') + 350));

  // Regression Replay: Run 45270 grok 1334 (BUG-45270-3 keystone card sync)
  const jdg45270 = JSON.parse(readText('candidate/rev43/fixtures/run_45270/debate_judgments.json'));
  const grok45270 = JSON.parse(String(jdg45270.find(x => /grok/i.test(x.judge_seat)).verdict_raw).split('\n[AUDIT')[0]).reasoning;
  const g70Before = grok45270
    .replace(/^(D2 vs C5 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^(D6 vs C4 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^KEYSTONE: D6 -- STANDS[^\n]*/m, 'KEYSTONE: D6 -- BROKEN -- D6 is broken.');
  const ch70 = new Map();
  for (const ln of grok45270.split('\n')) {
    if (ln.startsWith('D2 vs C5 ')) ch70.set(ln.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S5', to: ln, over: [] });
    if (ln.startsWith('D6 vs C4 ')) ch70.set(ln.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S7', to: ln, over: [] });
    if (ln.startsWith('KEYSTONE: D6 -- STANDS')) ch70.set('KEYSTONE: D6 -- BROKEN -- D6 is broken.', { sid: 'S25', to: ln, over: [] });
  }
  const g70Cand = rcFixCand(g70Before, ch70);
  check('S2 Regression (45270 grok 1334): D6 -> STANDS and ; so STANDS. without ; so KEYSTONE BROKEN.',
    g70Cand.includes('RULING -- D6 -- STANDS') && g70Cand.includes('; so STANDS.') && !g70Cand.includes('; so KEYSTONE BROKEN.'));

  // WALL-14350 R1 Unchanged-grade trailing preservation test on 6.4e-6
  {
    const rawTrailingSame = [
      'RULING -- D3 -- STANDS',
      'CLAIM: timing claim',
      'NAMED BY: "Matthew 1:25"',
      'RULE: Commitment 3',
      'APPLIED: the rows meet the press; so STANDS, while C2 still remains contested.',
      '',
      'RULING -- D4 -- STANDS',
      'CLAIM: origin claim',
      'NAMED BY: "Matthew 1:20"',
      'RULE: Commitment 3',
      'APPLIED: the rows meet the press; so BROKEN, while D2 remains open.',
    ].join('\n');
    const trMap = new Map([
      ['RULING -- D3 -- STANDS', { sid: 'S9', to: 'RULING -- D3 -- STANDS (clarified in send-back)', over: [] }],
      ['RULING -- D4 -- STANDS', { sid: 'S10', to: 'RULING -- D4 -- STANDS (reaffirmed)', over: [] }],
    ]);
    const trOut = rcFixCand(rawTrailingSame, trMap);
    check('S2 WALL-14350 R1 Unchanged-grade preserves trailing clause (", while C2 still remains contested.")',
      trOut.includes('APPLIED: the rows meet the press; so STANDS, while C2 still remains contested.') &&
      trOut.includes('APPLIED: the rows meet the press; so STANDS, while D2 remains open.'),
      trOut);
  }

  // BUG-45417-3c: cureRecompute dropped-premise RULING & APPLIED sync (LIB[1366])
  // Extract real Cure Check compiled helper code up to the node's main execution body (all LIB functions included cleanly)
  const buildMinimalCureVM = (libParts) => {
    const pAll = libParts.map['Cure Check'].p;
    const firstStr = pAll.findIndex(e => Array.isArray(e) && typeof e[0] === 'string');
    const libEntries = firstStr >= 0 ? pAll.slice(0, firstStr) : pAll;
    const realLibSrc = libEntries.map(e => typeof e === 'number'
      ? libParts.lines[e]
      : libParts.lines.slice(e[0], e[1] + 1).join('\n')
    ).join('\n');
    const mockRe = { all: () => [], first: () => ({ json: {} }), isExecuted: false };
    return vm.runInNewContext(
      `(function(){
        const $=nm=>nm==='Shared Library'?{params:{jsCode:${JSON.stringify(libParts === candParts ? candLibRaw : baseLibRaw)}}}:mockRe;
        const $input={all:()=>[],first:()=>({json:{}})};
        ${realLibSrc}
        return function runCure(raw, F, v, reply){
          const txt = cureJText(raw, true);
          const R = cureRecompute('grok', txt, F, [], v, reply);
          const outRaw = R ? cureRewrite(raw, true, R, 'grok', F) : raw;
          return { R, outRaw };
        };
      })()`,
      { console, mockRe }
    );
  };

  const runCureBase = buildMinimalCureVM(baseParts);
  const runCureCand = buildMinimalCureVM(candParts);

  // Replay Run 45417 grok 1337 #67004: Defender Premise 3 dropped by CORRECTED COUNT DEFENDER 2
  const gkPreCureReasoning = gkObj.reasoning
    .replace(/^DEFENSE STANDING:.*$/m, 'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=3')
    .replace(/^CONCEDED LINKS: 2 --.*$/m, 'CONCEDED LINKS: 3 -- Premise 1 UNEXHIBITED, Premise 2 UNEXHIBITED, Premise 3 UNEXHIBITED.')
    .replace(/^RULING -- Premise 5 against the challenger -- SPARED.*$/m, 'RULING -- Premise 5 against the challenger -- UNEXHIBITED');
  const gkPreCureJson = JSON.stringify({
    verdict_tag: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'COLLAPSED',
    conceded_links: 3,
    challenger_conceded_links: 4,
    counted_premises_defender: [1, 2, 3],
    counted_premises_challenger: [1, 3, 5, 6],
    reasoning: gkPreCureReasoning,
  }, null, 2);
  const gkF0 = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 3, challenge_standing: 'COLLAPSED', challenger_conceded_links: 4 };
  const gkCureV = [{ status: 'CURED', side: 'DEFENDER', premise: 3, rule: 'K-UNX', why: 'TRIAL rule (K-UNX-A): CORRECTED COUNT 2 takes the premise out of the count' }];
  const gkCureReply = { ok: true, text: 'CORRECTED COUNT: DEFENDER 2\nCORRECTED STANDING: DEFENDER PROP-DEPENDENT' };

  const cBase = runCureBase(gkPreCureJson, gkF0, gkCureV, gkCureReply);
  const cCand = runCureCand(gkPreCureJson, gkF0, gkCureV, gkCureReply);

  const cBaseReason = JSON.parse(cBase.outRaw.split('\n[AUDIT')[0]).reasoning;
  const cCandReason = JSON.parse(cCand.outRaw.split('\n[AUDIT')[0]).reasoning;

  check('S2c grok 1337 #67004 Baseline leaves Defender Premise 3 RULING as UNEXHIBITED',
    cBaseReason.includes('RULING -- Premise 3 against the defender -- UNEXHIBITED'));
  check('S2c grok 1337 #67004 Candidate flips Defender Premise 3 RULING to SPARED & updates APPLIED',
    !cCandReason.includes('RULING -- Premise 3 against the defender -- UNEXHIBITED') &&
    cCandReason.includes('RULING -- Premise 3 against the defender -- SPARED (derived by the engine from CORRECTED COUNT after cure; pkgRCD)') &&
    !cCandReason.includes('the record does not give that he knew himself the father') &&
    cCandReason.includes('Premise 3 against the defender updated to SPARED'),
    cCandReason.slice(cCandReason.indexOf('RULING -- Premise 3'), cCandReason.indexOf('RULING -- Premise 3') + 380));
  check('S2c Negative: Challenger Premise 3 RULING (same premise number on opposite side) stays UNEXHIBITED',
    cCandReason.includes('RULING -- Premise 3 against the challenger -- UNEXHIBITED'));
  check('S2c Negative: Defender Premise 1 & 2 (not dropped in cure) stay UNEXHIBITED',
    cCandReason.includes('RULING -- Premise 1 against the defender -- UNEXHIBITED') &&
    cCandReason.includes('RULING -- Premise 2 against the defender -- UNEXHIBITED'));

  // Adversarial DEFECT-R44-1 regressions on real Run 45417 minimax4 1336 format:
  // Defender cards read "RULING -- Premise 1 (LINK 5) -- UNEXHIBITED" / "RULING -- Premise 3 (LINK none) -- UNEXHIBITED"
  // Challenger cards read "RULING -- Challenger Premise 1 -- UNEXHIBITED" / "RULING -- Challenger Premise 3 -- UNEXHIBITED"
  const mmPreCureObj = {
    verdict_tag: 'BROKEN',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 4,
    challenger_conceded_links: 4,
    counted_premises_defender: [1, 2, 3, 4],
    counted_premises_challenger: [1, 2, 3, 5],
    reasoning: mmPre,
  };
  const mmPreCureJson = JSON.stringify(mmPreCureObj, null, 2);
  const mmF0 = { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 4, challenge_standing: 'COLLAPSED', challenger_conceded_links: 4 };

  // (a) Drop ONLY Challenger Premise 3 -> Defender RULING -- Premise 3 (LINK none) & its APPLIED stay untouched!
  const mmDropCh3 = runCureCand(
    mmPreCureJson, mmF0,
    [{ status: 'CURED', side: 'CHALLENGER', premise: 3, rule: 'K-UNX', why: 'TRIAL rule (K-UNX-A): CORRECTED COUNT 3 takes the premise out of the count' }],
    { ok: true, text: 'CORRECTED COUNT: CHALLENGER 3\nCORRECTED STANDING: CHALLENGER PROP-DEPENDENT' }
  );
  const mmCh3R = JSON.parse(mmDropCh3.outRaw.split('\n[AUDIT')[0]).reasoning;
  check('S2c DEFECT-R44-1 (a) minimax4 drop CHALLENGER Premise 3: flips Challenger Premise 3 only & leaves Defender Premise 3 (LINK none) + APPLIED untouched',
    mmCh3R.includes('RULING -- Challenger Premise 3 -- SPARED (derived by the engine from CORRECTED COUNT after cure; pkgRCD)') &&
    mmCh3R.includes('Challenger Premise 3 updated to SPARED') &&
    mmCh3R.includes('RULING -- Premise 3 (LINK none) -- UNEXHIBITED') &&
    mmCh3R.includes("the answer neither applies Deuteronomy 22:21 to Mary nor answers Matthew 1:20's stated origin"),
    mmCh3R.slice(mmCh3R.indexOf('RULING -- Premise 3'), mmCh3R.indexOf('RULING -- Premise 3') + 320));

  // (b) Drop ONLY Challenger Premise 1 -> Defender RULING -- Premise 1 (LINK 5) & its APPLIED stay untouched!
  const mmDropCh1 = runCureCand(
    mmPreCureJson, mmF0,
    [{ status: 'CURED', side: 'CHALLENGER', premise: 1, rule: 'K-UNX', why: 'TRIAL rule (K-UNX-A): CORRECTED COUNT 3 takes the premise out of the count' }],
    { ok: true, text: 'CORRECTED COUNT: CHALLENGER 3\nCORRECTED STANDING: CHALLENGER PROP-DEPENDENT' }
  );
  const mmCh1R = JSON.parse(mmDropCh1.outRaw.split('\n[AUDIT')[0]).reasoning;
  check('S2c DEFECT-R44-1 (b) minimax4 drop CHALLENGER Premise 1: flips Challenger Premise 1 only & leaves Defender Premise 1 (LINK 5) + APPLIED untouched',
    mmCh1R.includes('RULING -- Challenger Premise 1 -- SPARED (derived by the engine from CORRECTED COUNT after cure; pkgRCD)') &&
    mmCh1R.includes('Challenger Premise 1 updated to SPARED') &&
    mmCh1R.includes('RULING -- Premise 1 (LINK 5) -- UNEXHIBITED') &&
    mmCh1R.includes('repeats an unsupported prior knowing; so UNEXHIBITED.'),
    mmCh1R.slice(mmCh1R.indexOf('RULING -- Premise 1'), mmCh1R.indexOf('RULING -- Premise 1') + 320));

  // (c) Drop ONLY Defender Premise 3 -> Defender Premise 3 (LINK none) flips to SPARED, Challenger Premise 3 stays UNEXHIBITED!
  const mmDropDef3 = runCureCand(
    mmPreCureJson, mmF0,
    [{ status: 'CURED', side: 'DEFENDER', premise: 3, rule: 'K-UNX', why: 'TRIAL rule (K-UNX-A): CORRECTED COUNT 3 takes the premise out of the count' }],
    { ok: true, text: 'CORRECTED COUNT: DEFENDER 3\nCORRECTED STANDING: DEFENDER PROP-DEPENDENT' }
  );
  const mmDef3R = JSON.parse(mmDropDef3.outRaw.split('\n[AUDIT')[0]).reasoning;
  check('S2c DEFECT-R44-1 (c) minimax4 drop DEFENDER Premise 3: flips Defender Premise 3 (LINK none) & leaves Challenger Premise 3 + APPLIED untouched',
    mmDef3R.includes('RULING -- Premise 3 (LINK none) -- SPARED (derived by the engine from CORRECTED COUNT after cure; pkgRCD)') &&
    mmDef3R.includes('Premise 3 (LINK none) updated to SPARED') &&
    mmDef3R.includes('RULING -- Challenger Premise 3 -- UNEXHIBITED') &&
    mmDef3R.includes('the quoted verse names a damsel in her father\'s house'),
    mmDef3R.slice(mmDef3R.indexOf('RULING -- Challenger Premise 3'), mmDef3R.indexOf('RULING -- Challenger Premise 3') + 320));

  // (d) Bare Premise 3 disambiguation via NAMED BY ([DR3])
  const bareJson = JSON.stringify({
    verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 2, challenger_conceded_links: 2,
    reasoning: [
      'CONCEDED LINKS: 2', 'CHALLENGER CONCEDED LINKS: 2',
      'RULING -- Premise 3 -- UNEXHIBITED',
      'NAMED BY: "Galatians 4:29 test" ([DR3])',
      'APPLIED: stale reason; so UNEXHIBITED.',
    ].join('\n'),
  });
  const bareF0 = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 2, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 2 };
  const bareDef = JSON.parse(runCureCand(bareJson, bareF0, [{ status: 'CURED', side: 'DEFENDER', premise: 3, rule: 'K-UNX', why: 'CORRECTED COUNT 1 takes the premise out of the count' }], { ok: true, text: 'CORRECTED COUNT: DEFENDER 1' }).outRaw.split('\n[AUDIT')[0]).reasoning;
  const bareCh = JSON.parse(runCureCand(bareJson, bareF0, [{ status: 'CURED', side: 'CHALLENGER', premise: 3, rule: 'K-UNX', why: 'CORRECTED COUNT 1 takes the premise out of the count' }], { ok: true, text: 'CORRECTED COUNT: CHALLENGER 1' }).outRaw.split('\n[AUDIT')[0]).reasoning;
  check('S2c Bare Premise 3 with NAMED BY ([DR3]): untouched by DEFENDER drop, flipped by CHALLENGER drop',
    bareDef.includes('RULING -- Premise 3 -- UNEXHIBITED') &&
    bareCh.includes('RULING -- Premise 3 -- SPARED (derived by the engine from CORRECTED COUNT after cure; pkgRCD)'));

  // WALL-14350 R2 catch(e) audit emission VM test: force a throw inside LIB[1366] try block via 2nd psGrades call
  {
    const pAll = candParts.map['Cure Check'].p;
    const firstStr = pAll.findIndex(e => Array.isArray(e) && typeof e[0] === 'string');
    const realLibSrc = pAll.slice(0, firstStr).map(e => typeof e === 'number'
      ? candParts.lines[e]
      : candParts.lines.slice(e[0], e[1] + 1).join('\n')
    ).join('\n').replace('function psGrades(', 'function __origPsGrades(');
    const mockRe = { all: () => [], first: () => ({ json: {} }), isExecuted: false };
    const throwRunner = vm.runInNewContext(
      `(function(){
        const $=nm=>nm==='Shared Library'?{params:{jsCode:${JSON.stringify(candLibRaw)}}}:mockRe;
        const $input={all:()=>[],first:()=>({json:{}})};
        function psGrades(){ if (arguments[1] === true) throw new Error('synthetic-psGrades-failure'); return __origPsGrades.apply(this, arguments); }
        ${realLibSrc}
        return function(raw, F, v, reply){
          return cureRecompute('grok', cureJText(raw, true), F, [], v, reply);
        };
      })()`,
      { console, mockRe }
    );
    const throwRes = throwRunner(
      gkPreCureJson, gkF0,
      [{ status: 'CURED', side: 'DEFENDER', rule: 'K-G3', why: 'standing reduced' }],
      { ok: true, text: 'CORRECTED COUNT: DEFENDER 2\nCORRECTED STANDING: DEFENDER PROP-DEPENDENT' }
    );
    check('S2c WALL-14350 R2 catch(e) emits [AUDIT v27: pkgRCD cureRecompute sync error -- ...] with ASCII --',
      Boolean(throwRes) &&
      throwRes.audit.includes('[AUDIT v27: pkgRCD cureRecompute sync error -- synthetic-psGrades-failure]') &&
      !throwRes.audit.includes('\u2014'),
      throwRes && throwRes.audit);
  }
}

// ============================================================================
// SUITE 3: BUG-45417-4 (D2 Build & D3 Build ROUND LABELS)
// ============================================================================
console.log('=== Suite 3: BUG-45417-4 (D2 Build & D3 Build ROUND LABELS) ===');
{
  const runRealBuild = (wf, nodeName) => {
    const code = getNodeCode(wf, nodeName);
    const libCode = getNodeCode(wf, 'Shared Library');
    const seatObj = { fam: 'openrouter', model: 'test/def', tok: 8000, profile: 'plain' };
    const mockMap = {
      'Shared Library': { params: { jsCode: libCode }, first: () => ({ json: {} }) },
      'Init with Guards': { first: () => ({ json: { dsys: 'DEF SYS', csys: 'CHA SYS', topic: 'Test topic', defender: seatObj, challenger: seatObj, run_token: 'RT-44', rc_labels: [], d_served: [], d_named: [] } }) },
      'Init Seats': { first: () => ({ json: { dsys: 'DEF SYS', csys: 'CHA SYS', topic: 'Test topic', defender: seatObj, challenger: seatObj, run_token: 'RT-44', dpos: 'Position D', cpos: 'Position C' } }) },
      'Resolve Seats': { first: () => ({ json: { defender: seatObj, challenger: seatObj, gl: [], gt: '', tt: '' } }) },
      'D1 Build': { first: () => ({ json: { opening_user: 'OPENING', call: { messages: [{ role: 'user', content: 'U1' }] } } }) },
      'D2 Build': { first: () => ({ json: { call: { messages: [{ role: 'user', content: 'U1' }, { role: 'assistant', content: 'A1' }, { role: 'user', content: 'U2' }] } } }) },
      'D1 Extract': { first: () => ({ json: { raw: 'D1 RAW' } }) },
      'C1B Extract': { first: () => ({ json: { raw: 'C1 RAW' } }) },
      'D2 Extract': { first: () => ({ json: { raw: 'D2 RAW' } }) },
      'C2B Extract': { first: () => ({ json: { raw: 'C2 RAW' } }) },
    };
    const defMock = { first: () => ({ json: { text: '', raw: '', rows: [], body: {} } }), all: () => [], isExecuted: false };
    const $ = (nm) => mockMap[nm] || defMock;
    return vm.runInNewContext(`(function(){ ${code} })()`, { $, console });
  };

  const d2Res = runRealBuild(candWf, 'D2 Build');
  const d3Res = runRealBuild(candWf, 'D3 Build');
  const d2User = (d2Res[0].json.call.body || d2Res[0].json.call).messages.slice(-1)[0].content;
  const d3User = (d3Res[0].json.call.body || d3Res[0].json.call).messages.slice(-1)[0].content;

  check('S3 D2 Build contains ROUND LABELS legend for Defender',
    d2User.includes('ROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender\'s rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger\'s rounds 1 to 4.') &&
    d2User.includes('You are the defender: your own round 1 is [CR1], and this round is [CR2].'));
  check('S3 D3 Build contains ROUND LABELS legend BEFORE LINK ROUND & premise-list rules and keeps end crisp',
    d3User.includes('ROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender\'s rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger\'s rounds 1 to 4.') &&
    d3User.includes('You are the defender: your own rounds 1 and 2 are [CR1] and [CR2], this round is [CR3], and the challenger\'s rounds 1 and 2 are [DR1] and [DR2].') &&
    d3User.indexOf('ROUND LABELS:') < d3User.indexOf('LINK ROUND -- exhibit-or-concede.') &&
    d3User.indexOf('ROUND LABELS:') < d3User.indexOf("CHALLENGER'S UNSUPPORTED-L4 PREMISES") &&
    d3User.includes("must not be listed. No commentary after the list."));
}

// ============================================================================
// SUITE 4: BUG-45417-6 (Build Save Body S-C, S-H, S-J Across All 5 Runs + Controls)
// ============================================================================
console.log('=== Suite 4: BUG-45417-6 (Build Save Body S-C, S-H, S-J Replay & Controls) ===');
{
  const mkBsbRunner = (wf) => {
    const lines = getNodeCode(wf, 'Build Save Body').split('\n');
    const sIdx = lines.findIndex(l => l.startsWith('{const SY=String(d.synthesis'));
    const eIdx = lines.findIndex((l, i) => i > sIdx && l.includes("SX.forEach(x=>FF.push('[AUDIT v23: SYNTHESIS CHECK"));
    const block = lines.slice(sIdx, eIdx + 1).join('\n');
    return new Function('d', 'S', `const FF=[];\n${block}\nreturn FF;`);
  };
  const runBsbBase = mkBsbRunner(baseWf);
  const runBsbCand = mkBsbRunner(candWf);

  let r45417 = JSON.parse(readText('inputs/run_45417_result.json'));
  if (Array.isArray(r45417)) r45417 = r45417[0];
  const m45270 = JSON.parse(readText('inputs/run_45270/meta.json'));
  let r45137 = JSON.parse(readText('inputs/run_45137/debate_results.json'));
  if (Array.isArray(r45137)) r45137 = r45137[0];
  let r45081 = JSON.parse(readText('inputs/run_45081/debate_results_row.json'));
  if (Array.isArray(r45081)) r45081 = r45081[0];
  let r44708 = JSON.parse(readText('inputs/run_44708/debate_result.json'));
  if (Array.isArray(r44708)) r44708 = r44708[0];

  const fixList = [
    {
      name: '45417',
      S: { defender: { profile: r45417.defender_profile || 'oracle' }, challenger: { profile: r45417.challenger_profile || 'plain' } },
      d: { cr1: r45417.claude_r1, cr2: r45417.claude_r2, cr3: r45417.engine_r3, cr4: r45417.defender_r4,
        gr1: r45417.engine_r1, gr2: r45417.engine_r2, dr3: r45417.challenger_r3, dr4: r45417.challenger_r4, synthesis: r45417.synthesis },
    },
    {
      name: '45270',
      S: { defender: { profile: m45270.defender_profile || 'oracle' }, challenger: { profile: m45270.challenger_profile || '' } },
      d: { cr1: readText('inputs/run_45270/D1_engine_r1.txt'), cr2: readText('inputs/run_45270/D2_engine_r2.txt'),
        cr3: readText('inputs/run_45270/D3_engine_r3.txt'), cr4: readText('inputs/run_45270/D4_defender_r4.txt'),
        gr1: readText('inputs/run_45270/C1_claude_r1.txt'), gr2: readText('inputs/run_45270/C2_claude_r2.txt'),
        dr3: readText('inputs/run_45270/C3_challenger_r3.txt'), dr4: readText('inputs/run_45270/C4_challenger_r4.txt'),
        synthesis: readText('inputs/run_45270/synthesis.txt') },
    },
    {
      name: '45137',
      S: { defender: { profile: r45137.defender_profile || 'oracle' }, challenger: { profile: r45137.challenger_profile || '' } },
      d: { cr1: readText('inputs/run_45137/D1_engine_r1.txt'), cr2: readText('inputs/run_45137/D2_engine_r2.txt'),
        cr3: readText('inputs/run_45137/D3_engine_r3.txt'), cr4: readText('inputs/run_45137/D4_defender_r4.txt'),
        gr1: readText('inputs/run_45137/C1_claude_r1.txt'), gr2: readText('inputs/run_45137/C2_claude_r2.txt'),
        dr3: readText('inputs/run_45137/C3_challenger_r3.txt'), dr4: readText('inputs/run_45137/C4_challenger_r4.txt'),
        synthesis: readText('inputs/run_45137/synthesis.txt') },
    },
    {
      name: '45081',
      S: { defender: { profile: r45081.defender_profile || '' }, challenger: { profile: r45081.challenger_profile || '' } },
      d: { cr1: readText('inputs/run_45081/def_r1_grok.txt'), cr2: readText('inputs/run_45081/def_r2_grok.txt'),
        cr3: readText('inputs/run_45081/def_r3_grok.txt'), cr4: readText('inputs/run_45081/def_r4_grok.txt'),
        gr1: readText('inputs/run_45081/chal_r1_spark.txt'), gr2: readText('inputs/run_45081/chal_r2_spark.txt'),
        dr3: readText('inputs/run_45081/chal_r3_spark.txt'), dr4: readText('inputs/run_45081/chal_r4_spark.txt'),
        synthesis: readText('inputs/run_45081/synthesis.txt') },
    },
    {
      name: '44708',
      S: { defender: { profile: r44708.defender_profile || '' }, challenger: { profile: r44708.challenger_profile || '' } },
      d: { cr1: readText('inputs/run_44708/02_engine_r1.md'), cr2: readText('inputs/run_44708/04_engine_r2.md'),
        cr3: readText('inputs/run_44708/05_engine_r3.md'), cr4: readText('inputs/run_44708/07_defender_r4.md'),
        gr1: readText('inputs/run_44708/01_claude_r1.md'), gr2: readText('inputs/run_44708/03_claude_r2.md'),
        dr3: readText('inputs/run_44708/06_challenger_r3.md'), dr4: readText('inputs/run_44708/08_challenger_r4.md'),
        synthesis: readText('inputs/run_44708/09_synthesis.md') },
    },
  ];

  for (const fx of fixList) {
    const bOut = runBsbBase(fx.d, fx.S);
    const cOut = runBsbCand(fx.d, fx.S);
    if (fx.name === '45417') {
      check('S4 Run 45417 Baseline had S-C + S-H + S-J (3 items)', bOut.length === 3, JSON.stringify(bOut));
      check('S4 Run 45417 Candidate eliminates S-C & S-J false positives while keeping real S-H (1 item)',
        cOut.length === 1 && cOut[0].includes('(S-H)'), JSON.stringify(cOut));
    } else if (fx.name === '45081') {
      check('S4 Run 45081 Baseline had S-C and S-H on CR3 PROVEN IN [DR3]', bOut.some(x => x.includes('(S-H)')));
      check('S4 Run 45081 Candidate clears false S-H on CR3 PROVEN IN [DR3] and false S-C',
        cOut.length === 0, JSON.stringify(cOut));
    } else if (fx.name === '45137') {
      check('S4 Run 45137 keeps genuine S-C 5-gram prose hit ("names the prophetess and a")',
        cOut.some(x => x.includes('(S-C)') && x.includes('names the prophetess and a')), JSON.stringify(cOut));
      check('S4 Run 45137 clears false S-C agreement items',
        !cOut.some(x => x.includes('listed as charged by neither side name verses')), JSON.stringify(cOut));
    } else if (fx.name === '44708') {
      check('S4 Run 44708 keeps genuine S-C hit, S-H (CR3 step self-quote), and S-I',
        cOut.some(x => x.includes('(S-C)') && x.includes('a virgin at the announcement')) &&
        cOut.some(x => x.includes('(S-H)')) && cOut.filter(x => x.includes('(S-I)')).length === 2, JSON.stringify(cOut));
    } else if (fx.name === '45270') {
      check('S4 Run 45270 preserves S-B, S-H (CR1), S-I with zero regression',
        cOut.length === bOut.length && cOut.every((v, idx) => v === bOut[idx]));
    }
  }

  // Unit Positive & Negative Controls for S-C, S-H, S-J
  const dUnit = {
    cr1: 'Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
    cr2: 'Defender notes opponent wording: "he says for that which is conceived in her is of the Holy Ghost, meaning origin." ([DR2])',
    cr3: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" -- PROVEN IN [DR2]\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES\n**1.** STEP: test charge -- ASSUMES: x -- Matthew 1:18 "found with child"',
    cr4: 'Custom closing text without truncated self-quote.',
    gr1: 'he says for that which is conceived in her is of the Holy Ghost, meaning origin.',
    gr2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: Mary of David -- Luke 1:27\nMatthew 1:20 "for that which is conceived in her is of the Holy Ghost" -- PROVEN',
    dr3: '', dr4: '',
    synthesis: [
      '## 1. Points neither side contests',
      '- **Uncontested reading.** Neither side disputes the words of Matthew 1:18 or Luke 1:27.',
      '- **Disputed claim smuggled.** Matthew 1:18 proves the physical seed.',
      '- **The defense’s method.** The defender answered every link. The rubric’s placeholder (“Noted. Not conceding here. Goes to review.”) **does not appear anywhere in this record**.',
      '- **Fabricated attribution.** The defender explicitly wrote: "This completely invented claim appears in no round anywhere."',
    ].join('\n'),
  };
  const S_unit = { defender: { profile: 'oracle' }, challenger: { profile: 'plain' } };
  const uOut = runBsbCand(dUnit, S_unit);
  check('S4 Control: S-C skips "Neither side disputes", STILL catches unexempted Matthew 1:18 item',
    uOut.some(x => x.includes('(S-C)') && x.includes('1 item(s)') && x.includes('Disputed claim smuggled')) &&
    !uOut.some(x => x.includes('Uncontested reading')), JSON.stringify(uOut));
  check('S4 Control: S-H skips post-quote ([DR2]) and PROVEN IN [DR2]',
    !uOut.some(x => x.includes('(S-H)')), JSON.stringify(uOut));
  check('S4 Control: S-J skips negated absence, STILL catches positive false attribution',
    uOut.some(x => x.includes('(S-J)') && x.includes('completely invented claim')) &&
    !uOut.some(x => x.includes('Noted. Not conceding here')), JSON.stringify(uOut));
}

// ============================================================================
// SUITE 5: WALL-14329 6b (Init with Guards __ORACLE_R41, Oracle-only)
// ============================================================================
console.log('=== Suite 5: WALL-14329 6b (Init with Guards __ORACLE_R41 Oracle-Only & Topic-Neutral) ===');
{
  const runInitGuards = (wf, defProfile, chaProfile) => {
    const code = getNodeCode(wf, 'Init with Guards');
    const libCode = getNodeCode(wf, 'Shared Library');
    const seats = {
      run_token: 'RT-G', topic: 'Synthetic topic', dpos: 'Position D', cpos: 'Position C',
      defender: { profile: defProfile, model: 'test/d' },
      challenger: { profile: chaProfile, model: 'test/c' },
      sd: null,
    };
    const $ = (nm) => {
      if (nm === 'Shared Library') return { params: { jsCode: libCode }, first: () => ({ json: {} }) };
      if (nm === 'Init Seats') return { first: () => ({ json: seats }) };
      if (nm === 'Resolve Seats') return { first: () => ({ json: { gt: 'GUARD', tt: 'TOPIC', gl: [] } }) };
      if (nm === 'Retrieve Held Conclusions') return { all: () => [] };
      throw new Error('Unexpected $(' + nm + ')');
    };
    return vm.runInNewContext(
      `(function(){ const $=__get$; ${code} })()`,
      { __get$: $, $execution: { customData: { set: () => {} } }, console }
    )[0].json;
  };

  const bPlain = runInitGuards(baseWf, 'plain', 'plain');
  const cPlain = runInitGuards(candWf, 'plain', 'plain');
  const bOrac = runInitGuards(baseWf, 'oracle', 'plain');
  const cOrac = runInitGuards(candWf, 'oracle', 'plain');

  check('S5 Non-Oracle dsys & csys 0-byte diff vs live Rev 43',
    cPlain.dsys === bPlain.dsys && cPlain.csys === bPlain.csys);
  check('S5 Oracle dsys contains ONLY the 2 agreed WALL-14329 6b rules (3rd preposition sentence dropped per WALL-14350)',
    cOrac.dsys.length > bOrac.dsys.length &&
    cOrac.dsys.includes('Do not project a lexical sense onto a verse addressee outside the served rows.') &&
    cOrac.dsys.includes('When citing a parallel witness from served rows, account for every clause in that verse.') &&
    !cOrac.dsys.includes('different preposition'));
  check('S5 Oracle challenger stays plain csys unchanged', cOrac.csys === bOrac.csys);

  const delta = cOrac.dsys.slice(bOrac.dsys.length);
  const topicWords = /\b(?:matthew|luke|isaiah|hebrews|deuteronomy|galatians|romans|samuel|genesis|joseph|mary|david|holy ghost|jesus|christ|virgin|conceived|espoused)\b/i;
  check('S5 Ruling 383: zero topic words in __ORACLE_R41 addition', !topicWords.test(delta), delta);
  check('S5 WALL-14339 C4: never instructs against citing any served row',
    !/do not cite\b|never cite\b|omit\s+(?:the\s+)?served/i.test(delta), delta);
}

console.log(`\nTOTAL CHECKS: ${passed + failed}, PASSED: ${passed}, FAILED: ${failed}`);
if (failed > 0) process.exit(1);
