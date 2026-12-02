'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const WF_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev16_readback.json');
const PATCH_PATH = path.join(__dirname, 'obj7_9_patch.json');

function sha256(s) {
  return crypto.createHash('sha256').update(String(s), 'utf8').digest('hex').slice(0, 16);
}

function applyPatch(code, target, replacement, label) {
  const idx = code.indexOf(target);
  if (idx < 0) throw new Error(`Target not found in ${label}`);
  if (code.indexOf(target, idx + 1) >= 0) throw new Error(`Target matched multiple times in ${label}`);
  return code.slice(0, idx) + replacement + code.slice(idx + target.length);
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

function runCodeNode(jsCode, mocks) {
  const fn = new Function('$', '$input', '$execution', jsCode);
  return fn(mocks.$, mocks.$input, mocks.$execution);
}

function main() {
  const wf = JSON.parse(fs.readFileSync(WF_PATH, 'utf8'));
  const patchSpec = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  const byName = Object.fromEntries(wf.nodes.map(n => [n.name, n]));

  const results = { passed: 0, checks: [] };
  const record = (name, detail) => {
    results.passed++;
    results.checks.push({ name, detail });
    console.log(`[PASS] ${name}: ${detail}`);
  };

  // =========================================================================
  // 1. OBJ-7: Apply patch to Init with Guards and run in Node VM
  // =========================================================================
  const p7 = patchSpec.patches.find(p => p.id === 'OBJ-7');
  const initBefore = byName['Init with Guards'].parameters.jsCode;
  const initAfter = applyPatch(initBefore, p7.target, p7.replacement, 'Init with Guards');

  // Verify JS syntax compiles cleanly
  new vm.Script('(function($,$input,$execution){\n' + initAfter + '\n})');
  record('OBJ-7 syntax compile', `Init with Guards sha256 ${sha256(initBefore)} -> ${sha256(initAfter)} (+${initAfter.length - initBefore.length} chars)`);

  // Verify 04.0 NO REASONING FIELD in patched Init with Guards
  assert(!/\breasoning_effort\b|\bthinking_budget\b|\bbudget_tokens\b/i.test(initAfter.slice(initBefore.indexOf(p7.target))),
    '04.0 NO REASONING FIELD violated in OBJ-7');
  record('OBJ-7 04.0 NO REASONING FIELD', 'zero reasoning/effort/thinking fields in added text');

  // Execute patched Init with Guards with Oracle as DEFENDER and non-Oracle as CHALLENGER
  const sharedLibCode = byName['Shared Library'].parameters.jsCode;
  const mockExec = { customData: { _m: new Map(), set(k, v) { this._m.set(k, v); } } };
  const makeMocks = (defProfile, chalProfile) => ({
    $: (name) => {
      if (name === 'Shared Library') return { params: { jsCode: sharedLibCode } };
      if (name === 'Init Seats') return {
        first: () => ({
          json: {
            run_token: 'test_obj7_9',
            topic: 'Did Christ have a biological father?',
            dpos: 'the affirmative',
            cpos: 'the negative',
            defender: { profile: defProfile, fam: 'google', model: 'gemini-4-hydrogen' },
            challenger: { profile: chalProfile, fam: 'meta', model: 'muse-spark-1.3' },
            sd: 'D'
          }
        })
      };
      if (name === 'Resolve Seats') return {
        first: () => ({
          json: { gt: '\n\n[DRIFT GUARDS: DG-8, DG-18, DG-57]', tt: '', gl: ['DG-8', 'DG-18', 'DG-57'] }
        })
      };
      if (name === 'Retrieve Held Conclusions') return { all: () => [] };
      throw new Error('Unexpected node lookup in Init with Guards: ' + name);
    },
    $input: { first: () => ({ json: {} }), all: () => [] },
    $execution: mockExec
  });

  const outDefOracle = runCodeNode(initAfter, makeMocks('oracle', 'scholar'))[0].json;
  const dsys = outDefOracle.dsys;
  const csys = outDefOracle.csys;
  const fref = outDefOracle.fref;

  // Verify all 4 OBJ-7 directives present in Oracle dsys
  assert(dsys.includes('CLAUSE-IN-PLACE FIRST (OBJ-7)'), 'Missing CLAUSE-IN-PLACE FIRST in Oracle dsys');
  assert(dsys.includes('MATTHEW 1:22-23 AND THE TWO-KINGS TIMING BOUND (Commitments 12/16)'), 'Missing Matt 1:22-23 timing bound');
  assert(dsys.includes('Isaiah 7:16') && dsys.includes('Isaiah 8:3-4'), 'Missing Isaiah 7:16 / 8:3-4 KJV bound');
  assert(dsys.includes('never substitute "young woman"'), 'Missing KJV virgin preservation rule');
  assert(dsys.includes('ADVERSE [L2] SUB-SENSE PAIRING') && dsys.includes('G4905') && dsys.includes('G1537'), 'Missing adverse [L2] pairing for G4905/G1537');
  assert(dsys.includes('EXHIBITED CANON COUNTS'), 'Missing exhibited canon count requirement');
  record('OBJ-7 Oracle dsys directives', 'All 4 directives present in Oracle defender system prompt');

  // Verify Rulings 382/383: ZERO GUARDHOLD / OBJ-7 instructions leak to non-Oracle Challenger or Analyst (fref)
  for (const marker of ['CLAUSE-IN-PLACE FIRST', 'TWO-KINGS TIMING BOUND', 'ADVERSE [L2] SUB-SENSE PAIRING', 'EXHIBITED CANON COUNTS', 'GUARD HOLD']) {
    assert(!csys.includes(marker), `Ruling 382/383 VIOLATION: ${marker} leaked into non-Oracle csys`);
    assert(!fref.includes(marker), `Ruling 382/383 VIOLATION: ${marker} leaked into analyst fref`);
  }
  record('OBJ-7 Rulings 382/383 isolation', 'Zero GUARDHOLD/OBJ-7 leak into non-Oracle challenger or analyst');

  // Also verify symmetric Oracle-as-CHALLENGER works cleanly without leaking to non-Oracle DEFENDER
  const outChalOracle = runCodeNode(initAfter, makeMocks('scholar', 'oracle'))[0].json;
  assert(outChalOracle.csys.includes('CLAUSE-IN-PLACE FIRST (OBJ-7)'), 'Missing OBJ-7 when Oracle is Challenger');
  assert(!outChalOracle.dsys.includes('CLAUSE-IN-PLACE FIRST (OBJ-7)'), 'OBJ-7 leaked to non-Oracle Defender');
  record('OBJ-7 Oracle-as-Challenger symmetry', 'Oracle gets OBJ-7 regardless of side; non-Oracle never does');

  // =========================================================================
  // 2. OBJ-9: Apply patch to D1..D4 Extract and replay against Runs 43759 & 43866
  // =========================================================================
  const p9 = patchSpec.patches.find(p => p.id === 'OBJ-9');
  const extractPatched = {};
  for (const nodeName of p9.nodes) {
    const before = byName[nodeName].parameters.jsCode;
    const after = applyPatch(before, p9.target, p9.replacement, nodeName);
    new vm.Script('(function($,$input,$execution){\n' + after + '\n})');
    extractPatched[nodeName] = { before, after };
    record(`OBJ-9 syntax compile (${nodeName})`, `sha256 ${sha256(before)} -> ${sha256(after)} (+${after.length - before.length} chars)`);
  }

  // Helper to run D1 Extract (which has the exact same stripScratchpad + wn390 pipeline as D2..D4)
  // and also extract and test the exact patched D1..D4 pipeline
  const runD1ExtractWithText = (text) => {
    const mocks = {
      $: (name) => {
        if (name === 'Init Seats') return { first: () => ({ json: { run_token: 'test_obj9' } }) };
        if (name === 'D1 Build') return { first: () => ({ json: { call: { fam: 'gemini', model: 'gemini-4-hydrogen' } } }) };
        if (name === 'Init with Guards') return { first: () => ({ json: { lab: { D: 'DEFENDER (affirmative)' } } }) };
        throw new Error('Unexpected node in D1 Extract: ' + name);
      },
      $input: {
        first: () => ({
          json: {
            candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
            usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 500 }
          }
        })
      },
      $execution: mockExec
    };
    return runCodeNode(extractPatched['D1 Extract'].after, mocks)[0].json;
  };

  // Real transcript replay 1: Run 43759 DEF_R3 (contains the live L324 leaked scratchpad!)
  const defR3_43759 = fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R3.md'), 'utf8');
  assert(defR3_43759.includes("Wait: let's check `[L2]` of Luke 1:13"), 'Expected live leak in 43759/DEF_R3.md');
  const h3610Before_43759 = (defR3_43759.match(/H3610/g) || []).length;
  const h7250Before_43759 = (defR3_43759.match(/H7250/g) || []).length;

  const res43759R3 = runD1ExtractWithText(defR3_43759);
  assert(!res43759R3.raw.includes("Wait: let's check"), 'Leaked "Wait: let\'s check" was NOT stripped in 43759 DEF_R3!');
  assert(!res43759R3.raw.includes('which is ON THE SHEET!'), 'Leaked "which is ON THE SHEET!" was NOT stripped!');
  assert(!res43759R3.raw.includes("Let's write:"), 'Leaked "Let\'s write:" was NOT stripped!');
  assert(!res43759R3.raw.includes('G3962 patḗr (no,'), 'Aborted draft G3962 was NOT stripped!');
  assert(res43759R3.raw.includes('-- [L2] G1135 gynḗ (a woman; specially, a wife:--wife, woman.) | [L3] Matthew 11:11'),
    'Finished -- [L2] G1135 answer was NOT preserved!');
  assert((res43759R3.raw.match(/H3610/g) || []).length === h3610Before_43759, 'H3610 count changed in 43759 DEF_R3!');
  assert((res43759R3.raw.match(/H7250/g) || []).length === h7250Before_43759, 'H7250 count changed in 43759 DEF_R3!');
  assert(res43759R3.round_fix.scratchpad_stripped === 1, `Expected 1 scratchpad strip in 43759 DEF_R3, got ${res43759R3.round_fix.scratchpad_stripped}`);
  record('OBJ-9 Run 43759 DEF_R3 L324 replay', `Stripped leaked scratchpad (count=${res43759R3.round_fix.scratchpad_stripped}), preserved G1135 answer + H3610 (${h3610Before_43759}) + H7250 (${h7250Before_43759})`);

  // Real transcript replay 2: Clean rounds of Run 43759 (DEF_R1, DEF_R2, DEF_R4) & Run 43866 (d1, d2, d3) -> 0 false positives!
  const cleanFiles = [
    path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R1.md'),
    path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R2.md'),
    path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R4.md'),
    path.join(ROOT, 'inputs', 'audit_43866', 'd1.txt'),
    path.join(ROOT, 'inputs', 'audit_43866', 'd2.txt'),
    path.join(ROOT, 'inputs', 'audit_43866', 'd3.txt')
  ];
  let totalH3610 = 0, totalH7250 = 0;
  for (const fp of cleanFiles) {
    const txt = fs.readFileSync(fp, 'utf8');
    const h1 = (txt.match(/H3610/g) || []).length;
    const h2 = (txt.match(/H7250/g) || []).length;
    totalH3610 += h1;
    totalH7250 += h2;
    const out = runD1ExtractWithText(txt);
    assert(!out.round_fix.scratchpad_stripped, `False positive scratchpad strip in ${path.basename(fp)}: ${out.round_fix.scratchpad_stripped}`);
    assert((out.raw.match(/H3610/g) || []).length === h1, `H3610 altered in ${path.basename(fp)}`);
    assert((out.raw.match(/H7250/g) || []).length === h2, `H7250 altered in ${path.basename(fp)}`);
  }
  record('OBJ-9 clean rounds zero false positives + H3610/H7250', `6 real rounds (43759 R1/R2/R4 + 43866 d1/d2/d3): 0 false strips, H3610=${totalH3610}/${totalH3610}, H7250=${totalH7250}/${totalH7250} preserved`);

  // Synthetic edge cases: standalone "Wait: let's check..." without backticks + parenthetical lexicon glosses untouched
  const synth = [
    '[L2] H3610 kilayim (dual of kele; two heterogeneities; divers seeds (-e kinds), mingled (seed).)',
    '[L2] H7250 raba (a primitive root; to squat or lie out flat, i.e. (specifically) in copulation; let gender, lie down.)',
    'Point 2. Wait: let\'s check [L2] of Romans 1:3 on the sheet first! -- [L2] G4690 sperma (something sown).'
  ].join('\n');
  const outSynth = runD1ExtractWithText(synth);
  assert(outSynth.raw.includes('H3610 kilayim (dual of kele; two heterogeneities; divers seeds (-e kinds), mingled (seed).)'), 'H3610 gloss damaged');
  assert(outSynth.raw.includes('H7250 raba (a primitive root; to squat or lie out flat, i.e. (specifically) in copulation; let gender, lie down.)'), 'H7250 gloss damaged');
  assert(!outSynth.raw.includes("Wait: let's check"), 'Synthetic standalone Wait: let\'s check not stripped');
  assert(outSynth.raw.includes('-- [L2] G4690 sperma (something sown).'), 'Following [L2] G4690 damaged');
  record('OBJ-9 synthetic edge cases', 'Standalone Wait: let\'s check stripped; H3610/H7250 parenthetical glosses + G4690 intact');

  console.log(`\nALL OBJ-7 & OBJ-9 CHECKS PASSED (${results.passed}/${results.passed}).`);
}

main();
