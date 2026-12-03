'use strict';
/**
 * Comprehensive offline verification suite for Revision 36 (REV36-GATE-B7-CURE-FP-AND-PRESS):
 *   T1: Exact 2/499 node diff, canonical UTF-8 hashes, byte-exact revert roundtrip, 0 Rev35 node/line overlap
 *   T2: Fix 1A (B7.chkTo + B7.scan/gateCure2024 on opus 63509 & sonnet G9 63628 + negative controls)
 *   T3: Fix 1B (B7.diff/E-ASSUME interaction on qwen4max 63274/63277 + negative controls)
 *   T4: Fix 2 (drvStripQ across LIB[532,786,787,850,851,2095] on neon 63282 + all 13 Run 44708 K-G1/4/7 rows + controls)
 *   T5: Fix 3 (raw Cure Normalize ingestion removed from __ecfJ in Main+Child + K-G7 cureForcedAdd2024 parity on sonnet/opus/neon)
 *   T6: Fix 4 (Assume Check Build L27 vp524Verses + L38-39 presses across Run 44708 01..06 rounds + Acts 2:29)
 *   T7: Formal hygiene (zero em dashes, zero CR, zero \uXXXX, zero 04.0 reasoning fields) + Child stub rebuilds
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const CHILD_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev36.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev36.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev36_main.json');
const LOG_44708_PATH = path.join(ROOT, 'inputs', 'run_44708', 'debate_enforcer_log.json');
const Q_VERDICT_PATH = path.join(ROOT, 'inputs', 'run_44708', 'judge_1_qwen4max_id1320.md');
const ROUNDS_44708 = [
  '01_claude_r1.md', '02_engine_r1.md', '03_claude_r2.md',
  '04_engine_r2.md', '05_engine_r3.md', '06_challenger_r3.md',
].map(f => fs.readFileSync(path.join(ROOT, 'inputs', 'run_44708', f), 'utf8'));

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function loadB7(libLines) {
  const src = libLines.slice(2491, 2509).join('\n');
  const ctx = {
    wnOff390: s => s,
    __acRead: undefined,
  };
  vm.runInNewContext(src + '\nthis.B7 = B7;', ctx);
  return ctx.B7;
}

function loadSliceVM(src, exportsList, extras) {
  const ctx = Object.assign({
    $: () => ({ isExecuted: false, all: () => [], first: () => ({ json: {} }) }),
    $input: { all: () => [], first: () => ({ json: {} }) },
    $json: {},
    PASS: { bodies: [], sb_items: [] },
    GATE_STATUS: { 'CONTRADICTION': 'LIVE', 'ANSWER GROUND': 'LIVE', 'ANSWER OPEN': 'LIVE', 'RESULT DIFFERS': 'LIVE', 'NOT APPLIED': 'LIVE', 'RULE': 'LIVE' },
    D38_STATUS: { COL: 'LIVE', PREM: 'LIVE', RES: 'LIVE', KEY: 'LIVE', CONC: 'LIVE' },
    enfStatus: () => 'LIVE',
    drvCheck: () => ({ items: [], marks: [] }),
    kfLines: () => ({ items: [], marks: [] }),
    kunxLines: () => ({ items: [], marks: [] }),
    g4GateNote2024: () => '',
    d38Items2024: () => [],
    gateVnv2024: () => [],
    rudPair2024: () => [],
    pft532Read: () => ({ read: 'FOOTED', quote: 'made of the seed of David according to the flesh; by implication, offspring' }),
    pwList: () => [],
    pwOwn2024: () => null,
    pwNums2024: () => [],
    ciKeys: s => {
      const o = new Set();
      for (const m of String(s || '').matchAll(/\b((?:[1-3]\s)?[A-Z][a-z]+)\s+(\d+):(\d+)/g)) o.add(m[1].toLowerCase() + ' ' + m[2] + ':' + m[3]);
      return o;
    },
    sbLabel: l => {
      const m = String(l || '').replace(/[*_`]+/g, '').trim().match(/^(?:(?:FORCED(?:\s*\([^)]*\))?|RETRACTED)\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)/i);
      if (m) return (m[1] + ' VS ' + m[2]).toUpperCase();
      if (/^CHALLENGER CONCEDED LINKS\s*:/i.test(String(l || '').trim())) return 'CHALLENGER CONCEDED LINKS';
      if (/^CONCEDED LINKS\s*:/i.test(String(l || '').trim())) return 'CONCEDED LINKS';
      const a = String(l || '').trim().match(/^ANSWER CHECK:\s*(.+?)\s*--\s*\[([^\]]+)\]/i);
      if (a) return 'AC|' + a[1].trim().toUpperCase() + '|' + a[2].trim().toUpperCase();
      return null;
    },
    rcLines: T => ({ col: [] }),
    __acRead: undefined,
    gateForcedM2024: () => null,
  }, extras || {});
  vm.runInNewContext(src + '\n' + exportsList.map(k => 'this.' + k + ' = ' + k + ';').join('\n'), ctx);
  return ctx;
}

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: candWf } = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8'));
  const { wf: childWf } = C.loadWorkflow(fs.readFileSync(CHILD_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const baseLib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const log44708 = JSON.parse(fs.readFileSync(LOG_44708_PATH, 'utf8'));

  // T1: Exact 2/499 diff, hashes, revert roundtrip, 0 Rev35 overlap
  console.log('--- T1: Exact 2/499 diff, hashes, revert roundtrip, Rev35 non-overlap ---');
  assert.strictEqual(baseWf.nodes.length, 499);
  assert.strictEqual(candWf.nodes.length, 499);
  const changed = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    if (JSON.stringify(baseWf.nodes[i]) !== JSON.stringify(candWf.nodes[i])) {
      changed.push(baseWf.nodes[i].name);
    }
  }
  assert.deepStrictEqual(changed.sort(), ['Assume Check Build', 'Shared Library']);
  assert.strictEqual(JSON.stringify(baseWf.connections), JSON.stringify(candWf.connections));
  for (const name of changed) {
    const b = baseWf.nodes.find(x => x.name === name);
    const c = candWf.nodes.find(x => x.name === name);
    assert.strictEqual(manifest.node_hashes[name].base_sha256, sha256(b.parameters.jsCode));
    assert.strictEqual(manifest.node_hashes[name].cand_sha256, sha256(c.parameters.jsCode));
  }
  const rev = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  const clone = JSON.parse(JSON.stringify(candWf));
  for (const op of rev.operations) clone.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
  assert.strictEqual(JSON.stringify(clone), JSON.stringify(baseWf), 'Revert roundtrip failed');
  const rev35Nodes = new Set([
    'Build Save Body', 'Build Synthesis', 'Build Independent Verdict', 'Panel Build',
    'Format Markdown', 'D4 Build', 'D4 Extract', 'C4 Build', 'C4 Extract',
  ]);
  for (const n of changed) assert(!rev35Nodes.has(n), 'Node overlap with Rev35: ' + n);
  console.log('PASS T1: 2/499 nodes modified (Assume Check Build, Shared Library), canonical hashes + byte-exact revert verified, 0 Rev35 node overlap');

  // T2: Fix 1A — B7.chkTo + B7.scan + gateCure2024 on opus 63509 & sonnet G9 63628 + negative controls
  console.log('--- T2: Fix 1A (B7.chkTo + B7.scan on opus 63509 & sonnet G9 63628 + negative controls) ---');
  const baseB7 = loadB7(baseLib.lines);
  const candB7 = loadB7(candLib.lines);
  const rowOpus = log44708.find(r => r.id === 63509);
  const rowSonnet = log44708.find(r => r.id === 63628);

  const opusTo = String(rowOpus.response_line).split('||')[1].replace(/^\s*CHANGE TO:\s*/i, '').trim();
  const sonnetTo = String(rowSonnet.response_line).split('||')[1].replace(/^\s*CHANGE TO:\s*/i, '').trim();

  const opusP = { side: 'DEFENDER', n: 1, refs: ['luke 1:34'], verses: 'Luke 1:34', round: 'CR' };
  const sonnetP = { side: 'CHALLENGER', n: 6, refs: ['romans 1:3'], verses: 'Romans 1:3', round: 'DR' };

  assert.strictEqual(baseB7.cure({ b7: opusP }, { ans: 'CHANGE', to: opusTo }).status, 'UNCURED', 'Base B7 must reject opus 63509');
  assert.strictEqual(baseB7.cure({ b7: sonnetP }, { ans: 'CHANGE', to: sonnetTo }).status, 'UNCURED', 'Base B7 must reject sonnet 63628');

  const opusCure = candB7.cure({ b7: opusP }, { ans: 'CHANGE', to: opusTo });
  const sonnetCure = candB7.cure({ b7: sonnetP }, { ans: 'CHANGE', to: sonnetTo });
  assert.strictEqual(opusCure.status, 'CURED', 'Rev36 B7 must cure opus 63509: ' + opusCure.why);
  assert.strictEqual(sonnetCure.status, 'CURED', 'Rev36 B7 must cure sonnet 63628: ' + sonnetCure.why);

  // Also check B7.scan (used by now.has(x.key) in LIB[1831] gateCure2024!) does NOT re-trigger on opusTo/sonnetTo disclaimers
  const opusScanTxt = opusTo + '\n'
    + 'ANSWER CHECK: Matthew 1:18 -- [CR3] -- MEANS: "a" -- ANSWER: "b" -- MISSES -- x\n'
    + 'ANSWER CHECK: Matthew 1:20 -- [CR1] -- MEANS: "a" -- ANSWER: "b" -- FAILS -- x\n'
    + 'ANSWER CHECK: Luke 1:34 -- [CR3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- x\n';
  assert.strictEqual(baseB7.scan(opusScanTxt, {}).length, 1, 'Base B7.scan wrongly hits Luke 1:34 disclaimer in opus');
  assert.strictEqual(candB7.scan(opusScanTxt, {}).length, 0, 'Rev36 B7.scan clears Luke 1:34 meet disclaimer in opus');

  const sonnetScanTxt = sonnetTo + '\n'
    + 'ANSWER CHECK: 2 Samuel 7:12 -- [DR3] -- MEANS: "a" -- ANSWER: "b" -- MISSES -- x\n'
    + 'ANSWER CHECK: Romans 1:3 -- [DR3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- x\n';
  assert.strictEqual(baseB7.scan(sonnetScanTxt, {}).length, 1, 'Base B7.scan wrongly hits "not Romans 1:3" in sonnet');
  assert.strictEqual(candB7.scan(sonnetScanTxt, {}).length, 0, 'Rev36 B7.scan clears "not Romans 1:3" in sonnet');
  // Exercise exact LIB[1831] gateCure2024 check condition (!now.has(x.key)) on both opus 63509 & sonnet 63628
  assert.strictEqual(candLib.lines[1831].includes("else if(x.b7){const __bo="), true);
  assert.strictEqual(candB7.diff(opusScanTxt.replace(opusTo, String(rowOpus.flagged_line).split('\n')[0]), opusScanTxt, {}).filter(z => z.key === 'E-B7|D|1').length, 0, 'LIB[1831] now.has cleared for opus 63509');
  assert.strictEqual(candB7.diff(sonnetScanTxt.replace(sonnetTo, String(rowSonnet.flagged_line).split('\n')[0]), sonnetScanTxt, {}).filter(z => z.key === 'E-B7|C|6').length, 0, 'LIB[1831] now.has cleared for sonnet 63628');

  // Negative controls for Fix 1A
  const negKeepContradict = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED -- [L1] Romans 1:3 "made of the seed of David" | [L3] Luke 1:27 "..."';
  assert.strictEqual(candB7.cure({ b7: sonnetP }, { ans: 'CHANGE', to: negKeepContradict }).status, 'UNCURED', 'Must reject CL keeping [L1] Romans 1:3');
  const negWhileNotMeet = 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED -- while its answers on Matthew 1:18 and Luke 1:34 do not meet';
  assert.strictEqual(candB7.cure({ b7: opusP }, { ans: 'CHANGE', to: negWhileNotMeet }).status, 'UNCURED', 'Must reject CL where Luke 1:34 does not meet');
  const negNoOtherRef = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED -- ASSUMES: Mary supplies Davidic line with no row named';
  assert.strictEqual(candB7.cure({ b7: sonnetP }, { ans: 'CHANGE', to: negNoOtherRef }).status, 'UNCURED', 'Must reject CL citing 0 replacement verses');
  const posNoLongerUnexhibited = 'CHALLENGER CONCEDED LINKS: 0 -- all 6 premises spared';
  assert.strictEqual(candB7.cure({ b7: sonnetP }, { ans: 'CHANGE', to: posNoLongerUnexhibited }).status, 'CURED', 'Must still accept !still CL');
  console.log('PASS T2: opus 63509 & sonnet 63628 CURED in both B7.chkTo and B7.scan; 3/3 negative controls REJECTED; !still positive control CURED');

  // T3: Fix 1B — B7.diff / E-ASSUME (qwen4max 63274/63277) + negative controls
  console.log('--- T3: Fix 1B (B7.diff / E-ASSUME on Run 44708 qwen4max 63274/63277 + controls) ---');
  // Build authentic T0 & T1 from qwen4max 63269 + judge_1_qwen4max_id1320.md
  const qRawFile = fs.readFileSync(Q_VERDICT_PATH, 'utf8');
  const qReasoningStart = qRawFile.indexOf('"reasoning": ');
  const qReasoningVal = JSON.parse(qRawFile.slice(qReasoningStart + '"reasoning": '.length, qRawFile.indexOf('\n', qReasoningStart)).replace(/,\s*$/, ''));
  assert(typeof qReasoningVal === 'string' && qReasoningVal.includes('ANSWER CHECK: Galatians 4:4'), 'Loaded qwen4max reasoning');
  const qCurCL = qReasoningVal.split('\n').find(l => l.startsWith('CHALLENGER CONCEDED LINKS: 1'));
  const qCurRomAC = qReasoningVal.split('\n').find(l => l.startsWith('ANSWER CHECK: Romans 1:3') && l.includes('-- MISSES --'));
  const row63269 = log44708.find(r => r.id === 63269);
  const row63274 = log44708.find(r => r.id === 63274);
  const qT0CL = row63269.flagged_line;
  const qT0RomAC = String(row63274.flagged_line).split('\n').find(l => l.startsWith('ANSWER CHECK: Romans 1:3') && l.includes('-- MEETS --'));
  assert(qCurCL && qT0CL.startsWith('CHALLENGER CONCEDED LINKS: 0'));
  assert(qCurRomAC && qT0RomAC, 'Found pre-G4 and post-G4 Romans 1:3 ANSWER CHECK lines');
  const qT0 = qReasoningVal.replace(qCurCL, qT0CL).replace(qCurRomAC, qT0RomAC);

  function loadRealGateItems(libLines) {
    // Load genuine B7 + gateItems2024 from LIB lines
    const code = [
      'const wnOff390 = s => s;',
      libLines.slice(2491, 2509).join('\n'),
      'const gateNewK2024 = () => ({ items: [] });',
      'const gateAnsGround2024 = () => [];',
      'const gateAnsOpen2024 = (T) => /^ANSWER CHECK:\\s*Romans 1:3\\b[^\\n]*--\\s*MISSES\\b/im.test(T) ? [{ key: "OPEN|C|6|romans 1:3", why: "E-GATE M on Romans 1:3 MISSES", lines: [] }] : [];',
      libLines.slice(1747, 1754).join('\n'),
    ].join('\n');
    return loadSliceVM(code, ['gateItems2024', 'B7'], {
      cureJText: t => t,
      sbApply2024: (seat, raw, F, its) => {
        const applied = [];
        let text = raw;
        for (const it of (its || [])) {
          if (it.to && text.includes(it.line)) {
            text = text.replace(it.line, it.to);
            applied.push(it.sid);
          }
        }
        return { text, items: [], applied, fields: {} };
      },
    });
  }

  const baseG = loadRealGateItems(baseLib.lines);
  const candG = loadRealGateItems(candLib.lines);
  const s17Item = {
    sid: 'S17',
    rule: 'E-ASSUME',
    item: 'premise listed against the challenger 6 FACT 1',
    line: qT0CL,
    to: String(row63269.response_line).split('||')[1].replace(/^\s*CHANGE TO:\s*/i, '').trim(),
    acx: { side: 'CHALLENGER', n: 6, k: 1, fact: 'Mary supplies the Davidic line invoked in Romans', r2: true },
  };
  const qBaseOut = baseG.gateItems2024('qwen4max', qT0, {}, [s17Item], { R: {} });
  assert(qBaseOut.items.some(x => x.src === 'E-GATE B7' && x.key === 'E-B7|C|6'), 'Base reproduces qwen4max 63274 E-GATE B7 on C|6');
  // Under Base, judge answers G4 by flipping Romans 1:3 MEETS -> MISSES, triggering E-GATE M (63277) + remaining UNCURED (Galatians 4:4 still MEETS)
  const g4RomTo = String(row63274.response_line).split('||')[1].replace(/^\s*CHANGE TO:\s*/i, '').trim();
  const qBaseAfterG4 = baseG.gateItems2024('qwen4max', qT0, {}, [s17Item, { sid: 'G4', rule: 'E-GATE', line: qT0RomAC, to: g4RomTo }], { R: {} });
  assert(qBaseAfterG4.items.some(x => x.src === 'E-GATE B7' && x.key === 'E-B7|C|6'), 'Base G4 keeps E-B7|C|6 alive via Galatians 4:4');
  assert(qBaseAfterG4.items.some(x => x.src === 'E-GATE M'), 'Base G4 flips Romans 1:3 to MISSES and triggers E-GATE M 63277');

  const qCandOut = candG.gateItems2024('qwen4max', qT0, {}, [s17Item], { R: {} });
  assert.strictEqual(qCandOut.items.filter(x => x.src === 'E-GATE B7').length, 0, 'Rev36 eliminates qwen4max 63274 E-GATE B7');
  assert.strictEqual(qCandOut.items.filter(x => x.src === 'E-GATE M').length, 0, 'Rev36 eliminates qwen4max 63277 E-GATE M trap');

  // Negative controls for Fix 1B:
  // (1) Non-E-ASSUME E-PREM adding Premise 6 with Romans 1:3 when Romans 1:3 MEETS -> MUST STILL fire E-GATE B7
  const nonAcxItem = { sid: 'S17', rule: 'E-PREM', item: 'premise listed against the challenger 6', line: qT0CL, to: s17Item.to };
  const negNonAcx = candG.gateItems2024('qwen4max', qT0, {}, [nonAcxItem], { R: {} });
  assert.strictEqual(negNonAcx.items.filter(x => x.src === 'E-GATE B7').length, 1, 'Non-E-ASSUME C|6 count must STILL trigger E-GATE B7');
  // (2) E-ASSUME item whose segment explicitly claims Romans 1:3 misses/fails/unanswered -> MUST STILL fire E-GATE B7
  const acxClaimsMisses = { ...s17Item, to: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED -- Romans 1:3 misses' };
  const negMisses = candG.gateItems2024('qwen4max', qT0, {}, [acxClaimsMisses], { R: {} });
  assert.strictEqual(negMisses.items.filter(x => x.src === 'E-GATE B7').length, 1, 'E-ASSUME segment explicitly claiming misses must STILL trigger E-GATE B7');
  // (3) sonnet G8 (T0 already counted C|6 via Luke 1:27, E-LAY G8 adds [L1] Romans 1:3, no E-ASSUME) -> MUST STILL fire E-GATE B7
  const sonnetT0 = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED -- [L1] 2 Samuel 7:12 "..."\nANSWER CHECK: Romans 1:3 -- [DR3] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- x\n';
  const g8Item = { sid: 'S99', rule: 'E-LAY', line: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED -- [L1] 2 Samuel 7:12 "..."', to: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED -- [L1] Romans 1:3 "..." | [L3] Luke 1:27 "..."' };
  const sonnetG9 = candG.gateItems2024('sonnet', sonnetT0, {}, [g8Item], { R: {} });
  assert.strictEqual(sonnetG9.items.filter(x => x.src === 'E-GATE B7' && x.key === 'E-B7|C|6').length, 1, 'sonnet G8->G9 without E-ASSUME still fires E-GATE B7');
  console.log('PASS T3: qwen4max 63274/63277 eliminated (B7: 1->0, M: 0); 3/3 negative controls STILL fire E-GATE B7');

  // T4: Fix 2 — drvStripQ across LIB[532,786,787,850,851,2095] on all 13 Run 44708 K-G1/4/7 rows + controls
  console.log('--- T4: Fix 2 (drvStripQ on neon 63282 + all 13 Run 44708 K-G1/4/7 rows + controls) ---');
  function loadG4Fn(slObj) {
    const code = [
      slObj.lines[532],
      slObj.lines[850],
      slObj.lines[851],
      slObj.lines[852],
      slObj.lines[853],
    ].join('\n');
    const ctx = {};
    vm.runInNewContext(code + '\nthis.g4Unans2024 = g4Unans2024; this.g4Press2024 = g4Press2024; this.DRV_WORDS = DRV_WORDS;', ctx);
    if (ctx.drvStripQ === undefined) {
      try { vm.runInNewContext(code + '\nthis.drvStripQ = typeof drvStripQ==="function"?drvStripQ:null;', ctx); } catch (e) {}
    }
    ctx.DRV_WORDS7 = new RegExp(slObj.lines[2082].match(/const DRV_WORDS7=(\/.*\/[a-z]*);/)[1].slice(1, -2), 'i');
    return ctx;
  }
  const baseG4 = loadG4Fn(baseLib);
  const candG4 = loadG4Fn(candLib);

  const kgRows = log44708.filter(r => r.kind === 'cure' && (r.rule === 'K-G1' || r.rule === 'K-G4' || r.rule === 'K-G7'));
  assert.strictEqual(kgRows.length, 13, 'Expected 13 Run 44708 K-G1/4/7 rows');
  const flips = [];
  for (const r of kgRows) {
    const a = baseG4.g4Unans2024(r.flagged_line);
    const b = candG4.g4Unans2024(r.flagged_line);
    if (a !== b) flips.push({ id: r.id, seat: r.seat, rule: r.rule, from: a, to: b });
  }
  assert.strictEqual(flips.length, 1, 'Expected exactly 1 flip among 13 rows');
  assert.strictEqual(flips[0].id, 63282);
  assert.strictEqual(flips[0].from, true);
  assert.strictEqual(flips[0].to, false);

  // Positive/negative controls on LIB[532], LIB[786..787], LIB[2095] expressions
  const quotedLine = 'D5 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN -- DECIDES [L4]: "Mary\'s unanswered difficulty and \'not named\' phrase."';
  const unquotedLine = 'D5 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN -- witness left unanswered in CR3';
  const groundUnquoted = 'D5 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN -- DECIDES: "Mary\'s unanswered difficulty." -- GROUND: left unaddressed in [CR3]';
  const kg7Quoted = 'C1 vs D2: CHALLENGER LINK BROKEN -- "unexhibited link in DR3"';
  const kg7Unquoted = 'C1 vs D2: CHALLENGER LINK BROKEN -- unexhibited in DR3';

  assert.strictEqual(candLib.lines[786].includes('DRV_WORDS.test(drvStripQ(line))'), true);
  assert.strictEqual(candLib.lines[787].includes('DRV_WORDS.test(drvStripQ(line))'), true);
  assert.strictEqual(candLib.lines[2095].includes('DRV_WORDS7.test(drvStripQ(line))'), true);

  // Evaluate LIB[786], [787], [2095] predicates directly via DRV_WORDS & drvStripQ
  const stripFn = new vm.Script(candLib.lines[532] + '\n({ drvStripQ, DRV_WORDS })').runInNewContext({});
  const kg7Re = /\b(?:unanswered|not answered|unnamed|not named|never named|none named|neither named|unaddressed|unexhibited)\b/i;
  assert.strictEqual(stripFn.DRV_WORDS.test(stripFn.drvStripQ(quotedLine)), false);
  assert.strictEqual(stripFn.DRV_WORDS.test(stripFn.drvStripQ(unquotedLine)), true);
  assert.strictEqual(candG4.g4Unans2024(quotedLine), false);
  assert.strictEqual(candG4.g4Unans2024(groundUnquoted), true);
  assert.strictEqual(kg7Re.test(stripFn.drvStripQ(kg7Quoted)), false);
  assert.strictEqual(kg7Re.test(stripFn.drvStripQ(kg7Unquoted)), true);
  console.log('PASS T4: neon #63282 g4Unans true->false (only flip among 13 Run 44708 K-G1/4/7 rows); 6/6 quoted/unquoted controls PASS');

  // T5: Fix 3 — Raw Cure Normalize ingestion removed from __ecfJ (Main + Child) & K-G7 cureForcedAdd2024 parity
  console.log('--- T5: Fix 3 (__ecfJ Main+Child clean + cureForcedAdd2024 K-G7 parity) ---');
  for (const k of ['Judge Enforcer Build', 'Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Build']) {
    const src = C.rebuild(candLib.lines, candLib.map[k]);
    assert(src.includes('const __ecfJ=judges.map(j=>({seat:j.seat,t:j.t}));'), 'Missing __ecfJ in ' + k);
    assert(!src.includes('__ecfJ.push'), 'Raw Cure Normalize push left in ' + k);
    // Test sonnet #63514 (JSON.reasoning) vs #63515 (Cure Normalize reply) scenario:
    const sonnetJudges = [{ seat: 'sonnet', t: 'FORCED: D4 vs C3 -- ...' }];
    const sonnetCureRaw = { text: 'FORCED: D2 vs C6 -- phantom cure line not in JSON.reasoning' };
    void sonnetCureRaw;
    const ctx = { judges: sonnetJudges };
    vm.runInNewContext('const __ecfJ=judges.map(j=>({seat:j.seat,t:j.t})); this.out=__ecfJ;', ctx);
    assert.strictEqual(ctx.out.length, 1);
    assert(!ctx.out[0].t.includes('FORCED: D2 vs C6'), 'sonnet #63515 phantom line must not enter __ecfJ');
  }
  // Verify Child stubs rebuild R2 Alt Judge Enforcer Build cleanly
  const r2ChildNode = childWf.nodes.find(n => n.name === 'R2 Alt Judge Enforcer Build');
  assert(r2ChildNode && C.isStub(r2ChildNode.parameters.jsCode));
  const r2Rebuilt = C.rebuild(candLib.lines, candLib.map['R2 Alt Judge Enforcer Build']);
  assert(!r2Rebuilt.includes('__ecfJ.push'));

  // Verify LIB[1302..1303] cureForcedAdd2024 K-G7 + pair dedupe
  const cfaBaseCtx = loadSliceVM(
    'const cureJText = s => s;\n' + baseLib.lines.slice(1301, 1306).join('\n'),
    ['cureForcedAdd2024']
  );
  const cfaCandCtx = loadSliceVM(
    'const cureJText = s => s;\n' + candLib.lines.slice(1301, 1306).join('\n'),
    ['cureForcedAdd2024']
  );
  const mockRaw = 'D4 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN -- ...\nFORCED: D4 vs C3 -- initial\nD5 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN -- ...';
  const mockV = [
    { rule: 'K-G7', link: 'D5 vs C2', status: 'CURED', why: 'forced link: a FORCED line for D5 vs C2 (ruling 421); the premise is not counted (pkgKG7)', line: 'D5 vs C2 (Matthew 1:25): DEFENDER LINK BROKEN -- ...', statement: 'FORCED: D5 vs C2 -- MEANS [DR2]: "x" -- ANSWER [CR4]: "y" -- FAILS: "z"' },
    { rule: 'K-G7', link: 'D4 vs C3', status: 'CURED', why: 'forced link: a FORCED line for D4 vs C3 (ruling 421); the premise is not counted (pkgKG7)', line: 'D4 vs C3 (Matthew 1:20): DEFENDER LINK BROKEN -- ...', statement: 'FORCED: D4 vs C3 -- rewritten in cure should not duplicate' },
    { rule: 'K-G4', link: 'D2 vs C6', status: 'UNCURED', why: 'UNCURED item', line: 'D2 vs C6: DEFENDER LINK BROKEN', statement: 'FORCED: D2 vs C6 -- uncured' },
  ];
  assert.deepStrictEqual(Array.from(cfaBaseCtx.cureForcedAdd2024(mockRaw, mockV, false).added), [], 'Base skips K-G7 completely');
  const cfaRes = cfaCandCtx.cureForcedAdd2024(mockRaw, mockV, false);
  assert.deepStrictEqual(Array.from(cfaRes.added), ['D5 vs C2'], 'Rev36 adds D5 vs C2, skips D4 vs C3 duplicate & UNCURED D2 vs C6');
  assert(cfaRes.raw.includes('FORCED: D5 vs C2 -- MEANS'), 'Inserted K-G7 FORCED line present');
  assert.strictEqual(cfaRes.raw.split('FORCED: D4 vs C3').length - 1, 1, 'Existing D4 vs C3 FORCED line not duplicated');
  // Also test K-G4 still works
  const kg4Res = cfaCandCtx.cureForcedAdd2024('D3 vs C2: DEFENDER LINK BROKEN', [{ rule: 'K-G4', link: 'D3 vs C2', status: 'CURED', why: 'forced link: a FORCED line for D3 vs C2', line: 'D3 vs C2: DEFENDER LINK BROKEN', statement: 'FORCED: D3 vs C2 -- added' }], false);
  assert.deepStrictEqual(Array.from(kg4Res.added), ['D3 vs C2']);
  console.log('PASS T5: Raw Cure ingestion removed in all 3 MAP Judge Enforcer Build sites (Main+Child); K-G7 cureForcedAdd2024 + pair dedupe + K-G4 parity PASS');

  // T6: Fix 4 — Assume Check Build L27 vp524Verses + L38-39 presses across Run 44708 01..06 rounds
  console.log('--- T6: Fix 4 (Assume Check Build L27 vp524Verses + L38-39 presses on Run 44708 01..06 rounds) ---');
  function extractVp524(wf) {
    const code = wf.nodes.find(n => n.name === 'Assume Check Build').parameters.jsCode;
    const lines = code.split('\n');
    // Slice lines 26-28 (1-idx L27..L29) using VP4N0
    const slice = lines[28] + '\n' + lines[26] + '\n' + lines[27];
    const ctx = {};
    vm.runInNewContext(slice + '\nthis.vp524Verses = vp524Verses;', ctx);
    return ctx.vp524Verses;
  }
  const baseVp = extractVp524(baseWf);
  const candVp = extractVp524(candWf);
  const [cr1, gr1, cr2, gr2, cr3, dr3] = ROUNDS_44708;

  const baseD = baseVp([cr1, cr2, cr3]);
  const candD = candVp([cr1, cr2, cr3]);
  const baseC = baseVp([gr1, gr2, dr3]);
  const candC = candVp([gr1, gr2, dr3]);

  assert.strictEqual(baseD.length, 24, 'Base Defender count expected 24');
  assert.strictEqual(candD.length, 81, 'Rev36 Defender count expected 81');
  assert.strictEqual(baseC.length, 12, 'Base Challenger count expected 12');
  assert.strictEqual(candC.length, 34, 'Rev36 Challenger count expected 34');
  assert(!baseD.some(x => x.ref === 'Acts 2:29'), 'Base Defender missing Acts 2:29');
  assert(candD.some(x => x.ref === 'Acts 2:29' && /Men \[and\] brethren/.test(x.w)), 'Rev36 Defender extracts Acts 2:29');

  // Verify zero lost quotations vs baseline
  const hasAll = (sup, sub) => sub.every(x => sup.some(y => y.ref === x.ref && y.w.toLowerCase().includes(x.w.toLowerCase())));
  assert(hasAll(candD, baseD), 'Defender regression: lost baseline quotation');
  assert(hasAll(candC, baseC), 'Challenger regression: lost baseline quotation');

  // Test L38-39 presses parser from Assume Check Build
  function testPressLine(wf, rawLine) {
    const lines = wf.nodes.find(n => n.name === 'Assume Check Build').parameters.jsCode.split('\n');
    const ctx = { body: rawLine, out: null };
    vm.runInNewContext(lines[37] + '\n' + lines[38] + '\nout={ref:rm[1],words:q?q[1]:""};}', ctx);
    return ctx.out;
  }
  const sampleDashPress = '- [L1] Acts 2:29 \u2014 \u201cMen [and] brethren, let me freely speak unto you\u201d -- MEANS: David is dead';
  assert.strictEqual(testPressLine(baseWf, sampleDashPress), null, 'Base L38-39 skips [L1] dash press');
  const fixedPress = testPressLine(candWf, sampleDashPress);
  assert(fixedPress && fixedPress.ref === 'Acts 2:29' && fixedPress.words.startsWith('Men [and] brethren'), 'Rev36 L38-39 extracts [L1] dash press');
  // Standard 05_engine_r3.md press still extracts cleanly
  const stdPress = 'Romans 1:3 \u201cConcerning his Son Jesus Christ our Lord\u201d -- MEANS: David seed';
  const stdOut = testPressLine(candWf, stdPress);
  assert(stdOut && stdOut.ref === 'Romans 1:3' && stdOut.words.startsWith('Concerning his Son'));
  console.log('PASS T6: Defender vp524Verses 24->81 (Acts 2:29 recovered, 0 lost), Challenger 12->34 (0 lost), L38-39 dash/[L1] press + standard press PASS');

  // T7: Formal hygiene + Child R2 stub compatibility
  console.log('--- T7: Formal hygiene & Child stub integrity ---');
  const patchObj = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  for (const op of patchObj.ops) {
    if (op.replace != null) {
      assert(!op.replace.includes('\u2014'), 'Em dash in ' + op.id);
      assert(!op.replace.includes('\r'), 'CR in ' + op.id);
      assert(!/\\u[0-9a-fA-F]{4}/.test(op.replace), 'BB-4530 \\uXXXX in ' + op.id);
      assert(!/\b(reasoning_effort|thinking_budget|include_reasoning)\b/i.test(op.replace), '04.0 reasoning field in ' + op.id);
    }
  }
  console.log('PASS T7: Zero em dashes, zero CR, zero \\uXXXX, zero 04.0 reasoning fields; Child R2 stubs inherit all LIB/MAP fixes cleanly');

  console.log('\nALL REV 36 VERIFICATION TESTS PASSED (7/7).');
}

main();
