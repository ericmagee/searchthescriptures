#!/usr/bin/env node
/**
 * Standalone & Stacked Verification Suite for Optional REV44-PKGACT (BUG-45417-2).
 * Split out from candidate/rev44_bugfixes/ per Claude team WALL-14339 (B2/C2, #1355).
 * Tests both standalone wf_main_rev44_pkgact.json (on Rev 43 884f3e42) AND stacked
 * application of patch_pkgact.json onto candidate/rev44_bugfixes/wf_main_rev44_bugfixes.json.
 * Strictly offline (zero live n8n/DB writes).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev43_readback.json');
const PKG_PATH = path.join(__dirname, 'wf_main_rev44_pkgact.json');
const CORE_PATH = path.join(ROOT, 'candidate', 'rev44_bugfixes', 'wf_main_rev44_bugfixes.json');
const PATCH_SPEC = path.join(__dirname, 'patch_pkgact.json');

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const pkgWf = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));

function getNodeCode(wf, name) {
  return wf.nodes.find(x => x.name === name).parameters.jsCode;
}

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) passed++;
  else { failed++; console.error(`FAIL: ${name}${detail ? ' -> ' + detail : ''}`); }
}

console.log('=== Suite 1: Standalone REV44-PKGACT Replay on Run 45417 minimax4 1336 ===');
{
  const baseParts = C.splitLib(getNodeCode(baseWf, 'Shared Library'));
  const pkgParts = C.splitLib(getNodeCode(pkgWf, 'Shared Library'));
  check('P1 Only LIB[1477] modified vs Base', baseParts.lines.every((l, i) => i === 1477 ? l !== pkgParts.lines[i] : l === pkgParts.lines[i]));

  const mkRcFix = (parts) => {
    const grSrc = C.rebuild(parts.lines, parts.map['Gate Record']);
    const preFn = grSrc.slice(0, grSrc.indexOf('function sbApply2024('));
    const oneNrm = parts.lines[1403].slice(parts.lines[1403].indexOf('const one='));
    const buildLine = parts.lines[1451];
    const rcdBlock = parts.lines.slice(1469, 1478).join('\n');
    return vm.runInNewContext(
      `(function(){ ${preFn} return function(rawText, initMap){ const text=cureJText(rawText,true), lines=text.split('\\n'); ${oneNrm} const map=new Map(initMap); ${buildLine}\n${rcdBlock}\nreturn {text:build(map), map}; }; })()`,
      { console }
    );
  };
  const rcBase = mkRcFix(baseParts);
  const rcPkg = mkRcFix(pkgParts);

  const j45417 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45417_judgments.json'), 'utf8'));
  const elog45417 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45417_enforcer_log.json'), 'utf8'));
  const m857 = elog45417.find(r => r.id === 67857);
  const s18New = String(m857.full_reply).split('\n').find(l => /SENDBACK:\s*S18\b/.test(l)).split('CHANGE TO: ')[1].split(' || ')[0];

  const mmRaw = String(j45417.find(x => x.judge_seat === 'minimax4').verdict_raw);
  const mmObj = JSON.parse(mmRaw.slice(0, mmRaw.indexOf('\n[AUDIT')));
  const mmReasoning = mmObj.reasoning;
  const origGalLine = 'ANSWER CHECK: Galatians 4:29 -- [DR3] -- MEANS: "the Spirit-phrase is said of Isaac" -- ANSWER: "misses" -- FAILS';
  const mmWithOrigGal = mmReasoning.replace(/^ANSWER CHECK:\s*Galatians 4:29\s*--\s*\[DR3\].*$/m, origGalLine);

  const initMap = new Map([[origGalLine, { sid: 'S18', to: s18New, over: [] }]]);
  const rBase = rcBase(mmWithOrigGal, initMap);
  const rPkg = rcPkg(mmWithOrigGal, initMap);

  check('P1 Baseline left CHALLENGER CONCEDED LINKS: 4 and Premise 5 UNEXHIBITED',
    rBase.text.includes('CHALLENGER CONCEDED LINKS: 4') &&
    rBase.text.includes('RULING -- Challenger Premise 5 -- UNEXHIBITED'));
  check('P1 Standalone pkgACT drops CHALLENGER CONCEDED LINKS 4 -> 3 & spares Premise 5 + RULING card',
    rPkg.text.includes('CHALLENGER CONCEDED LINKS: 3 -- Counted 1, 2, 3; spared 5 -- derived after S18 moved Galatians 4:29 to MEETS.') &&
    rPkg.text.includes('Premise 5: SPARED (Commitment 5; Galatians 4:29 ANSWER CHECK moved to MEETS after S18)') &&
    rPkg.text.includes('RULING -- Challenger Premise 5 -- SPARED (Commitment 5; moved to MEETS after S18)'),
    rPkg.text.slice(rPkg.text.indexOf('CHALLENGER CONCEDED LINKS'), rPkg.text.indexOf('CHALLENGER CONCEDED LINKS') + 400));

  // Negative Control: STEP/ASSUMES premise mentioning a verse whose ANSWER CHECK flips MUST NOT auto-spare!
  const stepText = mmWithOrigGal.replace(
    /^Premise 5: UNEXHIBITED.*$/m,
    'Premise 5: UNEXHIBITED -- STEP: Galatians 4:29 spirit claim -- ASSUMES: spiritual seed without a row -- ROWS GIVE: Galatians 4:29'
  );
  const rNeg = rcPkg(stepText, initMap);
  check('P1 Negative 1: STEP/ASSUMES premise is NOT auto-spared by 6.4e-4',
    rNeg.text.includes('CHALLENGER CONCEDED LINKS: 4') &&
    rNeg.text.includes('RULING -- Challenger Premise 5 -- UNEXHIBITED'));

  // Positive Control 2: (DR3) parenthesized tag supported identically
  const parenGal = 'ANSWER CHECK: Galatians 4:29 -- (DR3) -- MEANS: "x" -- ANSWER: "y" -- FAILS';
  const parenOut = rcPkg(mmReasoning.replace(/^ANSWER CHECK:\s*Galatians 4:29\s*--\s*\[DR3\].*$/m, parenGal), new Map([[parenGal, { sid: 'S18', to: s18New.replace('[DR3]', '(DR3)'), over: [] }]]));
  check('P1 Positive Control 2: (DR3) parenthesized tag supported identically',
    parenOut.text.includes('CHALLENGER CONCEDED LINKS: 3'));

  // Positive Control 3 & Cross-Side Control (WALL-14339 / grader 3c): Defender Premise 1 (LINK 5) syncs ONLY on DEFENDER flip, never on CHALLENGER flip
  const defPre = mmReasoning
    .replace(/^CONCEDED LINKS:.*$/m, 'CONCEDED LINKS: 2.\nPremise 1: UNEXHIBITED (Commitment 5 -- Hebrews 7:14 MISSES).\nPremise 3: UNEXHIBITED.')
    .replace(/^RULING -- Premise 1 \(LINK 5\) -- SPARED.*$/m, 'RULING -- Premise 1 (LINK 5) -- UNEXHIBITED')
    .replace(/^ANSWER CHECK:\s*Hebrews 7:14\s*--\s*\[CR3\].*$/m, 'ANSWER CHECK: Hebrews 7:14 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES')
    .replace(/^Premise 1: UNEXHIBITED -- STEP: routing David.*$/m, 'Premise 1: UNEXHIBITED (Commitment 5 -- Galatians 4:29 FAILS).')
    .replace(/^ANSWER CHECK:\s*Galatians 4:29\s*--\s*\[DR3\].*$/m, origGalLine);
  const defHebNew = 'ANSWER CHECK: Hebrews 7:14 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS';
  const defPkgOut = rcPkg(defPre, new Map([['ANSWER CHECK: Hebrews 7:14 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES', { sid: 'S10', to: defHebNew, over: [] }]]));
  check('P1 Hardening 3c (Defender flip): Defender RULING -- Premise 1 (LINK 5) -- UNEXHIBITED syncs to SPARED',
    defPkgOut.text.includes('CONCEDED LINKS: 1 -- Counted 3; spared 1 -- derived after S10 moved Hebrews 7:14 to MEETS.') &&
    defPkgOut.text.includes('RULING -- Premise 1 (LINK 5) -- SPARED (Commitment 5; moved to MEETS after S10)'),
    defPkgOut.text.slice(defPkgOut.text.indexOf('CONCEDED LINKS:'), defPkgOut.text.indexOf('CONCEDED LINKS:') + 240));

  const chFlipOnlyOut = rcPkg(defPre, initMap);
  check('P1 Hardening 3c Negative (Challenger flip): Challenger Premise 1 & 5 flip while Defender RULING -- Premise 1 (LINK 5) stays UNEXHIBITED',
    chFlipOnlyOut.text.includes('CHALLENGER CONCEDED LINKS: 2 -- Counted 2, 3; spared 1, 5 -- derived after S18 moved Galatians 4:29 to MEETS.') &&
    chFlipOnlyOut.text.includes('RULING -- Challenger Premise 1 -- SPARED (Commitment 5; moved to MEETS after S18)') &&
    chFlipOnlyOut.text.includes('RULING -- Premise 1 (LINK 5) -- UNEXHIBITED'),
    chFlipOnlyOut.text.slice(chFlipOnlyOut.text.indexOf('CHALLENGER CONCEDED LINKS:'), chFlipOnlyOut.text.indexOf('CHALLENGER CONCEDED LINKS:') + 280));
}

console.log('=== Suite 2: Stacked REV44-BUGFIXES + REV44-PKGACT Combined Test ===');
{
  if (fs.existsSync(CORE_PATH)) {
    const tmpOut = path.join(__dirname, '_tmp_stacked_vm.json');
    try {
      execFileSync('node', [
        path.join(ROOT, 'tools', 'repack_lib.js'),
        '--base', CORE_PATH,
        '--patch', PATCH_SPEC,
        '--out', tmpOut,
      ], { stdio: 'pipe' });
      const stWf = JSON.parse(fs.readFileSync(tmpOut, 'utf8'));
      const stParts = C.splitLib(getNodeCode(stWf, 'Shared Library'));
      const grSrc = C.rebuild(stParts.lines, stParts.map['Gate Record']);
      const preFn = grSrc.slice(0, grSrc.indexOf('function sbApply2024('));
      const oneNrm = stParts.lines[1403].slice(stParts.lines[1403].indexOf('const one='));
      const buildLine = stParts.lines[1451];
      const rcdBlock = stParts.lines.slice(1469, 1478).join('\n');
      const rcStacked = vm.runInNewContext(
        `(function(){ ${preFn} return function(rawText, initMap){ const text=cureJText(rawText,true), lines=text.split('\\n'); ${oneNrm} const map=new Map(initMap); ${buildLine}\n${rcdBlock}\nreturn build(map); }; })()`,
        { console }
      );
      const j45417 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45417_judgments.json'), 'utf8'));
      const elog45417 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs', 'run_45417_enforcer_log.json'), 'utf8'));
      const m857 = elog45417.find(r => r.id === 67857);
      const s18New = String(m857.full_reply).split('\n').find(l => /SENDBACK:\s*S18\b/.test(l)).split('CHANGE TO: ')[1].split(' || ')[0];
      const mmObj = JSON.parse(String(j45417.find(x => x.judge_seat === 'minimax4').verdict_raw).split('\n[AUDIT')[0]);
      const origGalLine = 'ANSWER CHECK: Galatians 4:29 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- FAILS';
      const outSt = rcStacked(
        mmObj.reasoning.replace(/^ANSWER CHECK:\s*Galatians 4:29\s*--\s*\[DR3\].*$/m, origGalLine),
        new Map([[origGalLine, { sid: 'S18', to: s18New, over: [] }]])
      );
      check('P2 Stacked: SPARED RULING Challenger Premise 5 ALSO clears old NOT COUNTED APPLIED prose via 6.4e-6',
        outSt.includes('RULING -- Challenger Premise 5 -- SPARED (Commitment 5; moved to MEETS after S18)') &&
        !outSt.includes('quotation differs from Galatians 4:29 and is marked NOT COUNTED') &&
        outSt.includes('Challenger Premise 5 updated to SPARED (S18); the earlier pre-change reasoning is superseded; so SPARED.'),
        outSt.slice(outSt.indexOf('RULING -- Challenger Premise 5'), outSt.indexOf('RULING -- Challenger Premise 5') + 380));
    } finally {
      for (const p of [tmpOut, tmpOut.replace(/\.json$/, '.report.json')]) {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    }
  } else {
    check('P2 Core candidate present for stacking test', false, CORE_PATH);
  }
}

console.log(`\nTOTAL CHECKS: ${passed + failed}, PASSED: ${passed}, FAILED: ${failed}`);
if (failed > 0) process.exit(1);
