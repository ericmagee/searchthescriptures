#!/usr/bin/env node
/**
 * Comprehensive Offline VM Replay & Adversarial Verification Suite for Revision 43 v2 (Path A, 7 packages).
 * Covers all 7 stacked packages against real candidate code (Main + Child + Shared Library) + CER/JCR untouched check:
 *   0. bug45137_3 cut (Close Enforcer Record & Judge Contradiction Record remain byte-identical to Rev 42 34a54d7c)
 *   1. bug45270_1 (Send Back Build 60-item priority ordering on Run 45270 qwen4max 91 items + edge cases)
 *   2. bug45270_2 (LIB[3260] + Build Syn/Ind/Diag/Early Alt strict meta/ only cache_control + Child Rev 27 stub rebuild)
 *   3. bug45270_3 (pkgRCD LIB[1477] 6.4e-1b + 6.4e-6 keystone link ID sync on Run 45270 grok 1334 + controls)
 *   4. bug45270_4 (L2C LIB[3574] #{1,4}+** + LIB[126] #{1,4} ### ANSWER: binding + Build Save Body L150 + Condition 7a/7b)
 *   5. bug45270_5 (LIB[2788] pkgACX label + LIB[2946]/LIB[2508]/LIB[1831] E-GATE B7 multi-verse prompt & rejection)
 *   6. bug45270_6 (Citation Scan [L2] header carryover across Runs 45270, 45137, 45081 + unit controls)
 *   7. wall14265_4a_4d (Init with Guards __ORACLE_R41 Oracle-only topic-neutral additions & +0 non-oracle diff)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const CAND_PATH = path.join(__dirname, 'wf_main_rev43_candidate.json');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev42_readback.json');
const CHILD_CAND_PATH = path.join(__dirname, 'wf_child_rev43_candidate.json');

const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const childWf = JSON.parse(fs.readFileSync(CHILD_CAND_PATH, 'utf8'));

function getNodeCode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  if (!n || !n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}

const candLibRaw = getNodeCode(candWf, 'Shared Library');
const baseLibRaw = getNodeCode(baseWf, 'Shared Library');
const candParts = C.splitLib(candLibRaw);
const baseParts = C.splitLib(baseLibRaw);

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
// BASELINE PARITY: bug45137_3 excluded -> Close Enforcer Record & JCR untouched
// ============================================================================
console.log('=== Baseline Parity: bug45137_3 excluded (CER & JCR == Rev 42 34a54d7c) ===');
{
  check('P0 CER byte-identical to live Rev 42 34a54d7c',
    getNodeCode(candWf, 'Close Enforcer Record') === getNodeCode(baseWf, 'Close Enforcer Record'));
  check('P0 JCR byte-identical to live Rev 42 34a54d7c',
    getNodeCode(candWf, 'Judge Contradiction Record') === getNodeCode(baseWf, 'Judge Contradiction Record'));
}

// ============================================================================
// PACKAGE 2: BUG-45270-1 (Send Back Build 60-item cap prioritization)
// ============================================================================
console.log('=== Package 2: BUG-45270-1 (60-item Send-Back Priority) ===');
{
  const elog45270 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/run_45270/enforcer_log.json'), 'utf8'));
  const sbQ = elog45270.filter(r => r.seat === 'qwen4max' && r.kind === 'send_back' && r.rule !== 'E-GATE' && r.rule !== 'E-APPLY');
  check('P2 Fixture: Run 45270 qwen4max has 91 send_back items before gate/apply', sbQ.length === 91, `got ${sbQ.length}`);

  // Run the actual LIB[2929] priority sort snippet from candidate LIB in VM (preserving const list!)
  const priCode = candParts.lines[2929].slice(0, candParts.lines[2929].indexOf(" const items=list.slice(0,MAX)"));
  const runSort = (inputList) => vm.runInNewContext(`(function(){ const list = inputList.slice(); ${priCode}\n return { sent: list.slice(0, 60), dropped: list.slice(60) }; })()`, { inputList });

  const mock91 = sbQ.map((r, idx) => ({
    seat: r.seat,
    rule: r.rule,
    item: r.item,
    flagged_line: r.flagged_line,
    cure_reason: r.cure_reason,
    ...(r.rule === 'E-LAY' ? { lay: { trial: true } } : {}),
    _origIdx: idx,
  }));
  const res = runSort(mock91);
  const cntRules = arr => arr.reduce((m, x) => { m[x.rule] = (m[x.rule] || 0) + 1; return m; }, {});
  const sC = cntRules(res.sent);
  const dC = cntRules(res.dropped);

  check('P2 Replay 45270 qwen4max: keeps all 4 E-PREM in sent (was 0 sent)', sC['E-PREM'] === 4 && !dC['E-PREM'], JSON.stringify(sC));
  check('P2 Replay 45270 qwen4max: keeps E-ASSUME (1) and E-RES (1) in sent', sC['E-ASSUME'] === 1 && sC['E-RES'] === 1 && !dC['E-ASSUME'] && !dC['E-RES'], JSON.stringify(sC));
  check('P2 Replay 45270 qwen4max: keeps all 8 E-COL in sent', sC['E-COL'] === 8 && !dC['E-COL'], JSON.stringify(sC));
  check('P2 Replay 45270 qwen4max: enforced rules fill 60 before TRIAL E-LAY / E-L2G', res.sent.length === 60 && res.dropped.length === 31 && sC['E-ANS'] === 46 && dC['E-ANS'] === 15 && dC['E-LAY'] === 12 && dC['E-L2G'] === 4, `sent=${JSON.stringify(sC)} drop=${JSON.stringify(dC)}`);

  // Unit checks: enforced E-LAY (trial:false) beats E-ANS, E-KSC/E-B7/E-VOID beat E-COL, under-60 drops nothing, relative order preserved
  const unitList = [
    { rule: 'E-L2G', id: 'l2g1' },
    { rule: 'E-ANS', id: 'ans1' },
    { rule: 'E-ANS', id: 'ans2' },
    { rule: 'E-LAY', lay: { trial: true }, id: 'layT' },
    { rule: 'E-LAY', lay: { trial: false }, id: 'layE' },
    { rule: 'E-KSC', id: 'ksc' },
    { rule: 'E-B7', id: 'b7' },
    { rule: 'E-IMP', id: 'imp' },
    { rule: 'E-ASSUME', id: 'acx' },
    { rule: 'E-PREM', id: 'prem' },
  ];
  const uRes = runSort(unitList);
  const orderIds = uRes.sent.map(x => x.id);
  check('P2 Unit: Tier 0 (KSC, B7, ASSUME, PREM) precede Tier 1 (layE, IMP), which precede E-ANS (preserving relative order), then layT, then E-L2G',
    JSON.stringify(orderIds) === JSON.stringify(['ksc', 'b7', 'acx', 'prem', 'layE', 'imp', 'ans1', 'ans2', 'layT', 'l2g1']),
    JSON.stringify(orderIds));
  check('P2 Negative: <=60 items drops nothing', uRes.dropped.length === 0);
}

// ============================================================================
// PACKAGE 3: BUG-45270-2 (LIB[3260] + standalone meta/ cache_control + Child sync)
// ============================================================================
console.log('=== Package 3: BUG-45270-2 (OpenRouter meta/ cache_control & Child sync) ===');
{
  const extractOrcFn = code => {
    const m = code.match(/const __orc=[\s\S]*?return o;\};/);
    if (!m) throw new Error('Missing __orc');
    return vm.runInNewContext(`(function(){ ${m[0]} return __orc; })()`);
  };
  const orcTargets = [
    ['LIB[3260] (R2 Alternate Build / Alternate Build)', candParts.lines[3260]],
    ['Build Synthesis', getNodeCode(candWf, 'Build Synthesis')],
    ['Build Independent Verdict', getNodeCode(candWf, 'Build Independent Verdict')],
    ['Build Diagnostic Prompt', getNodeCode(candWf, 'Build Diagnostic Prompt')],
  ];
  for (const [label, src] of orcTargets) {
    const fn = extractOrcFn(src);
    const bodyIn = { model: 'meta/muse-spark-1.3', messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'short' }, { role: 'user', content: 'longest user prompt text' }] };
    const outMeta = fn(bodyIn, 'openrouter', 'meta/muse-spark-1.3', 'RT:seat');
    const outAnthropic = fn(bodyIn, 'openrouter', 'anthropic/claude-opus-5.5', 'RT:seat');
    const outOpenAI = fn(bodyIn, 'openrouter', 'openai/gpt-6.1-sol', 'RT:seat');
    const outNonOR = fn(bodyIn, 'meta', 'muse-spark-1.3', 'RT:seat');
    check(`P3 ${label}: adds strict meta/ system cache_control without marking user messages`,
      Array.isArray(outMeta.messages[0].content) && outMeta.messages[0].content[0].cache_control.type === 'ephemeral' &&
      outMeta.messages[1].content === 'short' &&
      outMeta.messages[2].content === 'longest user prompt text',
      JSON.stringify(outMeta.messages));
    check(`P3 Negative ${label}: leaves openrouter anthropic/*, openai/*, and direct fam untouched (Condition 6)`,
      typeof outAnthropic.messages[0].content === 'string' && typeof outOpenAI.messages[0].content === 'string' && typeof outNonOR.messages[0].content === 'string');
  }

  // Early Alternate Build __carry
  const eaCode = getNodeCode(candWf, 'Early Alternate Build');
  const eaM = eaCode.match(/const __carry=\(([\s\S]*?)\);\s*\/\* pkgE4/);
  const carryFn = vm.runInNewContext(`(function(){ const $ = ()=>({isExecuted:false}); return (${eaM[1]}); })()`);
  const eaOut = carryFn({ model: 'meta/muse-spark-1.3', messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'USR' }] });
  const eaNeg = carryFn({ model: 'x-ai/grok-4.7', messages: [{ role: 'user', content: 'USR' }] });
  check('P3 Early Alternate Build: marks meta/* longest user message with ephemeral cache_control',
    Array.isArray(eaOut.messages[1].content) && eaOut.messages[1].content[0].cache_control.type === 'ephemeral');
  check('P3 Negative Early Alternate Build: leaves non-listed x-ai/* untouched', typeof eaNeg.messages[0].content === 'string');

  // Verify ALL 16 Child stubs rebuild against Candidate Main pass.lib (incl. R2 Alternate Build using LIB[3260])
  const childStubs = childWf.nodes.filter(n => n.parameters && typeof n.parameters.jsCode === 'string' && C.isStub(n.parameters.jsCode));
  check('P3 Child Rev 27: has 16 pass.lib stubs', childStubs.length === 16, `got ${childStubs.length}`);
  const r2ab = C.rebuild(candParts.lines, candParts.map['R2 Alternate Build']);
  check('P3 Child Rev 27: R2 Alternate Build rebuilt from candidate LIB contains strict meta|google|qwen regex', r2ab.includes('meta|google|qwen'));
}

// ============================================================================
// PACKAGE 4: BUG-45270-3 / WALL-14265 5c (pkgRCD LIB[1477] keystone link ID sync)
// ============================================================================
console.log('=== Package 4: BUG-45270-3 (pkgRCD LIB[1477] keystone card sync) ===');
{
  const grCand = C.rebuild(candParts.lines, candParts.map['Gate Record']);
  const grBase = C.rebuild(baseParts.lines, baseParts.map['Gate Record']);
  const buildRcFixHarness = (grSrc, libParts) => {
    const preFn = grSrc.slice(0, grSrc.indexOf('function sbApply2024('));
    const oneNrmLine = libParts.lines[1403].slice(libParts.lines[1403].indexOf('const one='));
    const buildLine = libParts.lines[1451];
    const rcdBlock = libParts.lines.slice(1469, 1478).join('\n');
    const runner = vm.runInNewContext(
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
    return runner;
  };
  const rcFixCand = buildRcFixHarness(grCand, candParts);
  const rcFixBase = buildRcFixHarness(grBase, baseParts);

  // Load Run 45270 grok 1334 from debate_judgments.json AND raw text
  const jdg45270 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/run_45270/debate_judgments.json'), 'utf8'));
  const grokDb = jdg45270.find(x => /grok/i.test(x.judge_seat || ''));
  const grokRawStr = String(grokDb.verdict_raw);
  const grokJsonObj = JSON.parse(grokRawStr.slice(0, grokRawStr.indexOf('\n[AUDIT')));
  const grokPreRcd = String(grokJsonObj.reasoning).replace(/\r\n/g, '\n');
  // Note: in Run 45270, S5/S7/S25 had already moved D2 vs C5, D6 vs C4 -> UNDERDETERMINED and KEYSTONE: D6 -> STANDS
  // Test LIB[1477] pkgRCD directly on rawGrokBefore (before those send-backs) + map of S5/S7/S25 changes:
  const rawGrokBefore = grokPreRcd
    .replace(/^(D2 vs C5 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^(D6 vs C4 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^KEYSTONE: D6 -- STANDS[^\n]*/m, 'KEYSTONE: D6 -- BROKEN -- D6, Christ had a biological father, is broken.');
  const changesGrok = new Map();
  for (const ln of grokPreRcd.split('\n')) {
    if (ln.startsWith('D2 vs C5 ')) changesGrok.set(ln.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S5', to: ln, over: [] });
    if (ln.startsWith('D6 vs C4 ')) changesGrok.set(ln.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S7', to: ln, over: [] });
    if (ln.startsWith('KEYSTONE: D6 -- STANDS')) changesGrok.set('KEYSTONE: D6 -- BROKEN -- D6, Christ had a biological father, is broken.', { sid: 'S25', to: ln, over: [] });
  }
  const fixedBase = rcFixBase(rawGrokBefore, changesGrok);
  const fixedCand = rcFixCand(rawGrokBefore, changesGrok);
  check('P4 Baseline repro (Run 45270 grok 1334): live missed RULING -- D6 -- BROKEN',
    fixedBase.includes('RULING -- D6 -- BROKEN') && fixedBase.includes('; so KEYSTONE BROKEN.'));
  check('P4 Replay (Run 45270 grok 1334): rev43 flips RULING -- D6 -- BROKEN -> STANDS and syncs APPLIED',
    !fixedCand.includes('RULING -- D6 -- BROKEN') &&
    fixedCand.includes('RULING -- D6 -- STANDS (derived by the engine from KEYSTONE D6 STANDS after') &&
    fixedCand.includes('; so STANDS.') &&
    !fixedCand.includes('; so KEYSTONE BROKEN.'),
    fixedCand.slice(fixedCand.indexOf('RULING -- D6'), fixedCand.indexOf('RULING -- D6') + 350));

  // Positive control: RULING -- LINK D6 -- BROKEN
  const linkD6 = rawGrokBefore.replace('RULING -- D6 -- BROKEN', 'RULING -- LINK D6 -- BROKEN');
  const fixedLinkD6 = rcFixCand(linkD6, changesGrok);
  check('P4 Positive control: RULING -- LINK D6 -- BROKEN -> STANDS', fixedLinkD6.includes('RULING -- LINK D6 -- STANDS (derived by the engine'));

  // Negative controls: RULING -- D3 -- BROKEN stays untouched; RULING -- Defender Premise 6 -- BROKEN stays untouched; if KEYSTONE stays BROKEN, D6 stays BROKEN
  const withD3 = grokPreRcd + '\nRULING -- D3 -- BROKEN\nCLAIM: test\nNAMED BY: NONE\nRULE: Commitment 3\nAPPLIED: so BROKEN.';
  const fixedD3 = rcFixCand(rawGrokBefore.replace('RULING -- D6 -- BROKEN', 'RULING -- D3 -- BROKEN'), changesGrok);
  check('P4 Negative 1: non-keystone RULING -- D3 -- BROKEN untouched', fixedD3.includes('RULING -- D3 -- BROKEN'));
  const premRaw = rawGrokBefore.replace('RULING -- D6 -- BROKEN', 'RULING -- Defender Premise 6 -- BROKEN');
  check('P4 Negative 2: Premise 6 untouched', rcFixCand(premRaw, changesGrok).includes('RULING -- Defender Premise 6 -- BROKEN'));
  const chBroken = new Map([...changesGrok].filter(([, v]) => v.sid !== 'S25'));
  check('P4 Negative 3: when KEYSTONE stays BROKEN, RULING -- D6 -- BROKEN untouched', rcFixCand(rawGrokBefore, chBroken).includes('RULING -- D6 -- BROKEN'));
}

// ============================================================================
// PACKAGE 5: BUG-45270-4 (L2C ### ANSWER: blockAt + Build Save Body L150)
// ============================================================================
console.log('=== Package 5: BUG-45270-4 (L2C binding + Build Save Body) ===');
{
  const REFP = new Function(C.rebuild(candParts.lines, candParts.map['REFP']) + '\nreturn REFP;')();
  const mkL2C = (parts, key) => new Function('$', '__RF', "const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n" + C.rebuild(parts.lines, parts.map[key]) + '\nreturn L2C;')(() => ({ all: () => [] }), () => REFP);
  const l2ScanBase = mkL2C(baseParts, 'L2C Citation Scan');
  const l2ScanCand = mkL2C(candParts, 'L2C Citation Scan');
  const l2ExtCand = mkL2C(candParts, 'L2C Extract');

  const d3 = readText('candidate/rev43/fixtures/run_45270/D3_engine_r3.txt');
  const revNotes270 = readText('candidate/rev43/fixtures/run_45270/review_notes.txt');
  check('P5 Run 45270 review_notes fixture confirms 18 live NOT COUNTED baseline', revNotes270.includes('18 NOT COUNTED'));
  const baseTagsD3 = l2ScanBase.tags([['DEFENDER', 'CR3', d3]]);
  const candTagsD3 = l2ScanCand.tags([['DEFENDER', 'CR3', d3]]);
  const baseG5547 = baseTagsD3.find(t => (t.words || []).some(w => w.w === 'G5547') && (t.verses || []).includes('Acts 10:37'));
  const candG5547 = candTagsD3.find(t => (t.words || []).some(w => w.w === 'G5547') && (t.verses || []).includes('Acts 10:37'));

  check('P5 Baseline repro (Run 45270 CR3 G5547): live dropped Matthew 1:18 from G5547',
    baseG5547 && !baseG5547.verses.includes('Matthew 1:18'), JSON.stringify(baseG5547 && baseG5547.verses));
  check('P5 Replay (Run 45270 CR3 G5547): rev43 binds Matthew 1:18 inside ### ANSWER: Acts 10:38 -- D4 --',
    candG5547 && candG5547.verses.includes('Matthew 1:18') && candG5547.verses.includes('Acts 10:38'),
    JSON.stringify(candG5547 && candG5547.verses));

  // Verify L2C Extract (LIB[126]) parity as well
  const extG5547 = l2ExtCand.tags([['DEFENDER', 'CR3', d3]]).find(t => (t.words || []).some(w => w.w === 'G5547') && (t.verses || []).includes('Acts 10:37'));
  check('P5 L2C Extract (LIB[126]) parity: also binds Matthew 1:18 to CR3 G5547', extG5547 && extG5547.verses.includes('Matthew 1:18'));

  // Negative control: `### ANSWERS UNDER D4` heading must NOT merge adjacent distinct ANSWER blocks
  const d4 = readText('candidate/rev43/fixtures/run_45270/D4_defender_r4.txt');
  const d4TagsBase = l2ScanBase.tags([['DEFENDER', 'CR4', d4]]);
  const d4TagsCand = l2ScanCand.tags([['DEFENDER', 'CR4', d4]]);
  check('P5 Negative control: ### ANSWERS UNDER D4 does NOT merge separate ANSWER blocks',
    JSON.stringify(d4TagsBase.map(t => t.verses)) === JSON.stringify(d4TagsCand.map(t => t.verses)));

  // Condition 7a/7b: exact per-round L2C bound_changed + L2C.check NOT COUNTED before vs after on Run 45270 & Run 45137
  const owLex = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/run_45270/ow_lex_live.json'), 'utf8'));
  const kjvSet = { 'Luke 1:35': 'therefore', 'Matthew 1:16': 'begat' };
  const applyKjvEng = t => (t.round === 'DR1' && t.status === 'NOT COUNTED' && t.words.length === 1 && !t.words[0].ok && t.verses.some(v => kjvSet[v] === String(t.words[0].w).toLowerCase())) ? { ...t, status: 'COUNTED' } : t;
  const loadRounds = dir => [
    ['DEFENDER','CR1','C1_claude_r1.txt'],['CHALLENGER','DR1','D1_engine_r1.txt'],
    ['DEFENDER','CR2','C2_claude_r2.txt'],['CHALLENGER','DR2','D2_engine_r2.txt'],
    ['DEFENDER','CR3','D3_engine_r3.txt'],['CHALLENGER','DR3','C3_challenger_r3.txt'],
    ['DEFENDER','CR4','D4_defender_r4.txt'],['CHALLENGER','DR4','C4_challenger_r4.txt'],
  ].map(([s,r,f]) => [s, r, readText(`candidate/rev43/fixtures/${dir}/${f}`)]);
  const r270 = loadRounds('run_45270'), r137 = loadRounds('run_45137');
  const b270Raw = l2ExtCand.check(l2ScanBase.tags(r270), owLex.original_words, owLex.lexicon_words, undefined, null);
  const c270Raw = l2ExtCand.check(l2ScanCand.tags(r270), owLex.original_words, owLex.lexicon_words, undefined, null);
  const b270Eng = b270Raw.map(applyKjvEng), c270Eng = c270Raw.map(applyKjvEng);
  const byRound270 = {};
  for (const [, rd] of r270) {
    const br = b270Eng.filter(x => x.round === rd), cr = c270Eng.filter(x => x.round === rd);
    byRound270[rd] = {
      bc: br.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(cr[i].verses)).length,
      ncB: br.filter(x => x.status === 'NOT COUNTED').length,
      ncC: cr.filter(x => x.status === 'NOT COUNTED').length,
    };
  }
  check('P5 Run 45270 Condition 7b: bound_changed CR2:20, CR3:39, others 0; NOT COUNTED 18->14 (CR2: 4->1, CR3: 3->2)',
    byRound270.CR1.ncB === 3 && byRound270.CR1.ncC === 3 && byRound270.CR1.bc === 0 &&
    byRound270.DR1.ncB === 0 && byRound270.DR1.ncC === 0 && byRound270.DR1.bc === 0 &&
    byRound270.CR2.ncB === 4 && byRound270.CR2.ncC === 1 && byRound270.CR2.bc === 20 &&
    byRound270.DR2.ncB === 2 && byRound270.DR2.ncC === 2 && byRound270.DR2.bc === 0 &&
    byRound270.CR3.ncB === 3 && byRound270.CR3.ncC === 2 && byRound270.CR3.bc === 39 &&
    byRound270.DR3.ncB === 0 && byRound270.DR3.ncC === 0 && byRound270.DR3.bc === 0 &&
    byRound270.CR4.ncB === 5 && byRound270.CR4.ncC === 5 && byRound270.CR4.bc === 0 &&
    byRound270.DR4.ncB === 1 && byRound270.DR4.ncC === 1 && byRound270.DR4.bc === 0,
    JSON.stringify(byRound270));
  const nc270RawB = b270Raw.filter(x => x.status === 'NOT COUNTED').length;
  const nc270RawC = c270Raw.filter(x => x.status === 'NOT COUNTED').length;
  check('P5 Run 45270 raw L2C.check NOT COUNTED 20 -> 16 (-4 recovered)', nc270RawB === 20 && nc270RawC === 16, `${nc270RawB}->${nc270RawC}`);

  const b137 = l2ExtCand.check(l2ScanBase.tags(r137), owLex.original_words, owLex.lexicon_words, undefined, null);
  const c137 = l2ExtCand.check(l2ScanCand.tags(r137), owLex.original_words, owLex.lexicon_words, undefined, null);
  const bc137 = b137.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(c137[i].verses)).length;
  const nc137B = b137.filter(x => x.status === 'NOT COUNTED').length;
  const nc137C = c137.filter(x => x.status === 'NOT COUNTED').length;
  check('P5 Run 45137 Condition 7b: bound_changed == 0 across all 8 rounds, NOT COUNTED 5 -> 5',
    bc137 === 0 && nc137B === 5 && nc137C === 5, `bc=${bc137} nc=${nc137B}->${nc137C}`);

  // Preserved bold **ANSWER: compatibility (prevents Run 44708 regression) + negative control on bare plain ANSWER:
  const boldAnsDoc = '**ANSWER: Matthew 1:25 -- D3 --**\n[L1] Matthew 1:25 "And knew her not"\n\n[L2] ginosko (G1097) "to know"\n\n**ANSWER: Luke 1:34 -- D4 --**';
  const boldTags = l2ScanCand.tags([['DEFENDER', 'CR3', boldAnsDoc]]);
  check('P5 Preserved bold **ANSWER: compatibility in LIB[3574] (prevents Run 44708 regression)',
    boldTags.length === 1 && boldTags[0].verses.includes('Matthew 1:25'), JSON.stringify(boldTags));
  const hashMidDoc = '### ANSWER: Matthew 1:18 -- D1 --\n[L1] Matthew 1:18 "before they came together"\n\nNote on Luke 1:35\n\n[L2] synerchomai (G4905) "come together"';
  const plainMidDoc = 'ANSWER: Matthew 1:18 -- D1 --\n[L1] Matthew 1:18 "before they came together"\n\nNote on Luke 1:35\n\n[L2] synerchomai (G4905) "come together"';
  const hashMidScan = l2ScanCand.tags([['DEFENDER', 'CR3', hashMidDoc]]);
  const hashMidExt = l2ExtCand.tags([['DEFENDER', 'CR3', hashMidDoc]]);
  const plainScan = l2ScanCand.tags([['DEFENDER', 'CR3', plainMidDoc]]);
  const plainExt = l2ExtCand.tags([['DEFENDER', 'CR3', plainMidDoc]]);
  check('P5 Heading-prefix parity: ### ANSWER: binds across blank-line paragraphs under both LIB[3574] & LIB[126], while bare plain-line ANSWER: stays split',
    hashMidScan.length === 1 && hashMidScan[0].verses.includes('Matthew 1:18') &&
    hashMidExt.length === 1 && hashMidExt[0].verses.includes('Matthew 1:18') &&
    plainScan.length === 1 && !plainScan[0].verses.includes('Matthew 1:18') &&
    plainExt.length === 1 && !plainExt[0].verses.includes('Matthew 1:18'));

  // Negative control: unrelated `### SECTION ONE` paragraph break does NOT bind across blank lines
  const negDoc = '### SECTION ONE\n[L1] Matthew 1:18 "Jesus Christ"\n\nSome other point\n\n[L2] ginosko (G1097) "know"';
  const negTags = l2ScanCand.tags([['DEFENDER', 'CR3', negDoc]]);
  check('P5 Negative control: non-ANSWER ### heading stays paragraph-split',
    negTags.length === 1 && !negTags[0].verses.includes('Matthew 1:18'), JSON.stringify(negTags));

  // WALL-14289 Option B: case-sensitive ANSWER/MEANS + (:|--) rejects prose `## Answer to D2...` and gives 0 changed tags on Run 44708 & Run 45081
  const proseAnsDoc = "## Answer to D2 question on Juda, fathers' houses, fleshly seed\n[L1] Luke 2:48 \"thy father and I\"\n\n[L1] Numbers 1:18 \"by their families\"\n\n[L2] pater (G3962) \"father\"";
  const proseScan = l2ScanCand.tags([['CHALLENGER', 'CR3', proseAnsDoc]]);
  const proseExt = l2ExtCand.tags([['CHALLENGER', 'CR3', proseAnsDoc]]);
  check('P5 WALL-14289 Option B negative control: ## Answer to D2... prose heading stays split in BOTH LIB[3574] & LIB[126]',
    proseScan.length === 1 && !proseScan[0].verses.includes('Luke 2:48') &&
    proseExt.length === 1 && !proseExt[0].verses.includes('Luke 2:48'));

  const r44708 = [
    ['DEFENDER','CR1','01_claude_r1.md'],['CHALLENGER','DR1','02_engine_r1.md'],
    ['DEFENDER','CR2','03_claude_r2.md'],['CHALLENGER','DR2','04_engine_r2.md'],
    ['DEFENDER','CR3','05_engine_r3.md'],['CHALLENGER','DR3','06_challenger_r3.md'],
    ['DEFENDER','CR4','07_defender_r4.md'],['CHALLENGER','DR4','08_challenger_r4.md'],
  ].map(([s,r,f]) => [s, r, readText(`inputs/run_44708/${f}`)]);
  const s44708B = l2ScanBase.tags(r44708), s44708C = l2ScanCand.tags(r44708), e44708C = l2ExtCand.tags(r44708);
  const diff44708 = s44708B.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(s44708C[i].verses)).length;
  const split44708 = s44708C.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(e44708C[i].verses)).length;
  check('P5 WALL-14289 Run 44708: 0 changed tags vs Rev 42 and 0 LIB[126]/LIB[3574] split across all 236 tags',
    s44708B.length === 236 && diff44708 === 0 && split44708 === 0,
    `len=${s44708B.length} diff=${diff44708} split=${split44708}`);

  const r45081 = [
    ['DEFENDER','CR1','def_r1_grok.txt'],['CHALLENGER','DR1','chal_r1_spark.txt'],
    ['DEFENDER','CR2','def_r2_grok.txt'],['CHALLENGER','DR2','chal_r2_spark.txt'],
    ['DEFENDER','CR3','def_r3_grok.txt'],['CHALLENGER','DR3','chal_r3_spark.txt'],
    ['DEFENDER','CR4','def_r4_grok.txt'],['CHALLENGER','DR4','chal_r4_spark.txt'],
  ].map(([s,r,f]) => [s, r, readText(`inputs/run_45081/${f}`)]);
  const s45081B = l2ScanBase.tags(r45081), s45081C = l2ScanCand.tags(r45081), e45081C = l2ExtCand.tags(r45081);
  const diff45081 = s45081B.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(s45081C[i].verses)).length;
  const split45081 = s45081C.filter((x, i) => JSON.stringify(x.verses) !== JSON.stringify(e45081C[i].verses)).length;
  check('P5 WALL-14289 Run 45081: 0 changed tags vs Rev 42 and 0 LIB[126]/LIB[3574] split across all 422 tags',
    s45081B.length === 422 && diff45081 === 0 && split45081 === 0,
    `len=${s45081B.length} diff=${diff45081} split=${split45081}`);

  // Build Save Body L150 truncation lifted (test full Build Save Body code L150 expression on 18 NOT COUNTED tags)
  const bsbBase = getNodeCode(baseWf, 'Build Save Body');
  const bsbCand = getNodeCode(candWf, 'Build Save Body');
  new vm.Script(`(function(){ ${bsbCand} })()`, { filename: 'Build Save Body (rev43)' });
  const runL2RV = (bsbCode, tags) => {
    const m = bsbCode.match(/const __L2RV=\(\(\)=>\{([\s\S]*?)\}\)\(\);/);
    return vm.runInNewContext(`(function(){ function $(n){if(n==='Quote Report')return {first:()=>({json:{l2:{tags}}})};return {isExecuted:false,first:()=>({json:{}})};} ${m[1]} })()`, { tags });
  };
  const mock18 = Array.from({ length: 18 }, (_, i) => ({
    round: 'CR' + ((i % 4) + 1), status: 'NOT COUNTED', verses: ['Matthew 1:' + (i + 1)],
    words: [{ w: 'G' + (1000 + i), ok: false }]
  }));
  const rvBase = runL2RV(bsbBase, mock18)[0];
  const rvCand = runL2RV(bsbCand, mock18)[0];
  check('P5 Build Save Body L150: live truncates 18 NOT COUNTED at 12 (hides G1012..G1017), rev43 prints all 18',
    !rvBase.includes('G1017') && rvBase.includes('G1011') && rvCand.includes('G1017') && rvCand.includes('G1000'));
}

// ============================================================================
// PACKAGE 6: BUG-45270-5 (S23 pkgACX log label + E-GATE B7 multi-verse)
// ============================================================================
console.log('=== Package 6: BUG-45270-5 (pkgACX label + E-GATE B7 multi-verse) ===');
{
  // 6a. LIB[2788] log label check
  const lblExpr = candParts.lines[2788].slice(candParts.lines[2788].indexOf('(__ec?'), candParts.lines[2788].indexOf(":'')+''") > 0 ? candParts.lines[2788].indexOf(":'')") : candParts.lines[2788].indexOf(")'")+1);
  // Extract exact ternary by running the LIB[2788] ternary expression in VM
  const acxTernary = candParts.lines[2788].match(/\(__ec\?\([\s\S]*?\):''\)/)[0].slice(1, -1);
  const evalLbl = (it) => vm.runInNewContext(acxTernary, { it, B7: { LIVE: true }, __ec: { status: 'UNCURED', why: 'reason' } });
  check('P6 S23 pkgACX log label: shows CURE (ASSUMPTION ENFORCED, pkgACX) when it.acx set',
    evalLbl({ rule: 'E-ASSUME', acx: { side: 'DEFENDER', n: 3 } }).includes('| CURE (ASSUMPTION ENFORCED, pkgACX): UNCURED'));
  check('P6 S23 Negative control: pure trial item without acx/imp/b7/ksc/etc. still shows record-only until promoted',
    evalLbl({ rule: 'E-PREM' }).includes('| CURE (record-only until promoted): UNCURED'));

  // 6b. __b7R (LIB[2946]) & B7.diff (LIB[2508]) & Gate Record (LIB[1831]) multi-verse checks
  const b7RFn = vm.runInNewContext(`(function(){ const $ = ()=>null; ${candParts.lines[2946]}\n return __b7R; })()`);
  const msg2 = b7RFn({ b7: { side: 'CHALLENGER', n: 3, refs: ['haggai 1:1', 'haggai 2:23'], verses: 'Haggai 1:1, Haggai 2:23', entry: 'prem 3 entry' } });
  const msg1 = b7RFn({ b7: { side: 'CHALLENGER', n: 3, refs: ['haggai 1:1'], verses: 'Haggai 1:1', entry: 'prem 3 entry' } });
  check('P6 __b7R multi-verse prompt asks for every ANSWER CHECK line on Haggai 1:1, Haggai 2:23',
    msg2.includes('every ANSWER CHECK line on Haggai 1:1, Haggai 2:23 (one CHANGE TO line per verse; leaving any verse at MEETS leaves the self-contradiction uncured)'));
  check('P6 __b7R single-verse control keeps "that ANSWER CHECK line"',
    msg1.includes('CHANGE TO that ANSWER CHECK line') && !msg1.includes('every ANSWER CHECK line'));

  // B7.diff (LIB[2508]) direct VM multi-verse + single-verse test
  const b7Code = candParts.lines.slice(2491, 2509).join('\n');
  const B7cand = vm.runInNewContext(`(function(){ const wnOff390 = s => s; const $ = () => ({ isExecuted: false }); ${b7Code}\n return B7; })()`);
  const t0Single = 'CONCEDED LINKS: 0 -- none\nANSWER CHECK: Haggai 1:1 -- [CR4] -- MEANS: "governor" -- ANSWER: "office" -- MEETS -- ok\nANSWER CHECK: Haggai 2:23 -- [CR4] -- MEANS: "signet" -- ANSWER: "seal" -- MEETS -- ok';
  const t1Two = 'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED on Haggai 1:1 and Haggai 2:23\nANSWER CHECK: Haggai 1:1 -- [CR4] -- MEANS: "governor" -- ANSWER: "office" -- MEETS -- ok\nANSWER CHECK: Haggai 2:23 -- [CR4] -- MEANS: "signet" -- ANSWER: "seal" -- MEETS -- ok';
  const t1One = 'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED on Haggai 1:1\nANSWER CHECK: Haggai 1:1 -- [CR4] -- MEANS: "governor" -- ANSWER: "office" -- MEETS -- ok\nANSWER CHECK: Haggai 2:23 -- [CR4] -- MEANS: "signet" -- ANSWER: "seal" -- MEETS -- ok';
  const dTwo = B7cand.diff(t0Single, t1Two, {});
  const dOne = B7cand.diff(t0Single, t1One, {});
  check('P6 B7.diff (LIB[2508]) multi-verse prompt asks for every ANSWER CHECK line (one per verse)',
    dTwo.length === 1 && dTwo[0].why.includes('CHANGE TO every ANSWER CHECK line on Haggai 1:1, Haggai 2:23 (one line per verse; leaving any verse at MEETS leaves the self-contradiction uncured)'));
  check('P6 B7.diff (LIB[2508]) single-verse control keeps "the ANSWER CHECK line"',
    dOne.length === 1 && dOne[0].why.includes('CHANGE TO the ANSWER CHECK line graded MISSES or FAILS') && !dOne[0].why.includes('(one line per verse;'));

  // Gate Record B7 remaining verse rejection (LIB[1831])
  const gateSnippet = candParts.lines[1831].match(/else if\(x\.b7\)\{[\s\S]*?\}(?=\r?\n|$)/)[0].replace(/^else\s+/, '');
  const runGateB7 = (stillHas, remVerses) => {
    const aObj = { ans: 'CHANGE', to: 'ANSWER CHECK: Haggai 2:23 -- [CR4] -- MISSES', why: 'changed' };
    const ctx = {
      x: { gid: 'G1', key: 'E-B7|C|3', b7: { side: 'CHALLENGER', n: 3, refs: ['haggai 1:1', 'haggai 2:23'], verses: 'Haggai 1:1, Haggai 2:23' } },
      a: aObj,
      A: { G1: aObj },
      applied: new Set(['G1']),
      supBy: new Map(),
      B7: { cure: () => ({ status: 'CURED', why: 'the CHANGE TO grades the answer MISSES' }) },
      gateStands2024: () => true,
      R2: { T1: '', items: stillHas ? [{ key: 'E-B7|C|3', b7: { verses: remVerses } }] : [] },
      now: stillHas ? new Set(['E-B7|C|3']) : new Set(),
      cured: null,
      why: '',
    };
    vm.runInNewContext(gateSnippet, ctx);
    return ctx;
  };
  const gPartial = runGateB7(true, 'Haggai 1:1');
  const gFull = runGateB7(false, '');
  check('P6 Gate Record B7 partial cure fails and names remaining uncleared verse (Haggai 1:1)',
    gPartial.cured === false && gPartial.why.includes('still at MEETS on: Haggai 1:1'), gPartial.why);
  check('P6 Gate Record B7 full cure succeeds when all verses cleared', gFull.cured === true, gFull.why);
}

// ============================================================================
// PACKAGE 7: BUG-45270-6 / WALL-14265 2a, 5b (Citation Scan [L2] carryover)
// ============================================================================
console.log('=== Package 7: BUG-45270-6 (Citation Scan [L2] header carryover) ===');
{
  const csBaseCode = getNodeCode(baseWf, 'Citation Scan');
  const csCandCode = getNodeCode(candWf, 'Citation Scan');
  new vm.Script(`(async function(){ ${csCandCode} })()`, { filename: 'Citation Scan (rev43)' });

  function runCS(code, F) {
    const fn = new Function('$', '$input', code);
    const res = fn(nm => nm === 'Shared Library' ? { params: { jsCode: candLibRaw } } : { isExecuted: nm !== 'Regrade Load', first: () => ({ json: F }), all: () => [] }, { first: () => ({ json: {} }), all: () => [] });
    return res[0].json.items || [];
  }

  const f45270 = {
    cr1: readText('candidate/rev43/fixtures/run_45270/C1_claude_r1.txt'), gr1: readText('candidate/rev43/fixtures/run_45270/D1_engine_r1.txt'),
    cr2: readText('candidate/rev43/fixtures/run_45270/C2_claude_r2.txt'), gr2: readText('candidate/rev43/fixtures/run_45270/D2_engine_r2.txt'),
    cr3: readText('candidate/rev43/fixtures/run_45270/D3_engine_r3.txt'), dr3: readText('candidate/rev43/fixtures/run_45270/C3_challenger_r3.txt'),
    cr4: readText('candidate/rev43/fixtures/run_45270/D4_defender_r4.txt'), dr4: readText('candidate/rev43/fixtures/run_45270/C4_challenger_r4.txt'),
    synthesis: '',
  };
  const f45137 = {
    cr1: readText('candidate/rev43/fixtures/run_45137/C1_claude_r1.txt'), gr1: readText('candidate/rev43/fixtures/run_45137/D1_engine_r1.txt'),
    cr2: readText('candidate/rev43/fixtures/run_45137/C2_claude_r2.txt'), gr2: readText('candidate/rev43/fixtures/run_45137/D2_engine_r2.txt'),
    cr3: readText('candidate/rev43/fixtures/run_45137/D3_engine_r3.txt'), dr3: readText('candidate/rev43/fixtures/run_45137/C3_challenger_r3.txt'),
    cr4: readText('candidate/rev43/fixtures/run_45137/D4_defender_r4.txt'), dr4: readText('candidate/rev43/fixtures/run_45137/C4_challenger_r4.txt'),
    synthesis: '',
  };
  const f45081 = {
    cr1: readText('inputs/run_45081/def_r1_grok.txt'), gr1: readText('inputs/run_45081/chal_r1_spark.txt'),
    cr2: readText('inputs/run_45081/def_r2_grok.txt'), gr2: readText('inputs/run_45081/chal_r2_spark.txt'),
    cr3: readText('inputs/run_45081/def_r3_grok.txt'), dr3: readText('inputs/run_45081/chal_r3_spark.txt'),
    cr4: readText('inputs/run_45081/def_r4_grok.txt'), dr4: readText('inputs/run_45081/chal_r4_spark.txt'),
    synthesis: '',
  };

  const b45270 = runCS(csBaseCode, f45270);
  const c45270 = runCS(csCandCode, f45270);
  const hasLassBase = b45270.some(x => x.round === 'R2' && x.side === 'DEFENDER' && x.ref === 'Isaiah 7:14' && /a lass/i.test(x.quote));
  const hasLassCand = c45270.some(x => x.round === 'R2' && x.side === 'DEFENDER' && x.ref === 'Isaiah 7:14' && /a lass/i.test(x.quote));
  const hasRealIsaCand = c45270.some(x => x.round === 'R2' && x.side === 'DEFENDER' && x.ref === 'Isaiah 7:14' && /Therefore the Lord himself shall give you a sign/i.test(x.quote));
  check('P7 Baseline repro (Run 45270): live hits false DEFENDER R2 Isaiah 7:14 "a lass..." (matching review_notes)', hasLassBase);
  check('P7 Replay (Run 45270): rev43 eliminates all 9 [L2] bullet glosses including "a lass..." while preserving real Isaiah 7:14 KJV quotes',
    b45270.length === 1008 && c45270.length === 999 && !hasLassCand && hasRealIsaCand);

  const b45137 = runCS(csBaseCode, f45137);
  const c45137 = runCS(csCandCode, f45137);
  const b45081 = runCS(csBaseCode, f45081);
  const c45081 = runCS(csCandCode, f45081);
  check('P7 Replay (Run 45137): 0 regressions (655 === 655)', b45137.length === 655 && c45137.length === 655);
  check('P7 Replay (Run 45081): 0 regressions (591 === 591)', b45081.length === 591 && c45081.length === 591);

  // Unit controls (positive + negative)
  const fUnit = {
    cr1: [
      '[L2] The Hebrew words, as the sheet gives them:',
      '- H5959 almah, Isaiah 7:14: "a lass (as veiled or private); damsel, maid, virgin."',
      '  "a young woman married or not" (Genesis 24:16)',
      '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son."',
      '',
      '- Genesis 24:16: "neither had any man known her: and she went down to the well"',
    ].join('\n'),
    gr1: '', cr2: '', gr2: '', cr3: '', dr3: '', synthesis: '',
  };
  const uItems = runCS(csCandCode, fUnit);
  check('P7 Unit controls: skips bullet + indented continuation under [L2] header, preserves [L1] and post-blank-line quote',
    uItems.length === 2 && uItems[0].ref === 'Isaiah 7:14' && /Behold, a virgin/.test(uItems[0].quote) && uItems[1].ref === 'Genesis 24:16',
    JSON.stringify(uItems.map(x => ({ ref: x.ref, quote: x.quote }))));
}

// ============================================================================
// PACKAGE 8: WALL-14265 4a-4d (Init with Guards __ORACLE_R41 prompt checks)
// ============================================================================
console.log('=== Package 8: WALL-14265 4a-4d (Oracle Prompt Discipline) ===');
{
  const igBaseCode = getNodeCode(baseWf, 'Init with Guards');
  const igCandCode = getNodeCode(candWf, 'Init with Guards');
  new vm.Script(`(async function(){ ${igCandCode} })()`, { filename: 'Init with Guards (rev43)' });

  function runIG(code, defProf, chalProf) {
    const seats = {
      run_token: 'RT-IG', topic: 'Test topic', dpos: 'Position D', cpos: 'Position C',
      defender: { profile: defProf }, challenger: { profile: chalProf },
      sd: null,
    };
    const $ = (nm) => {
      if (nm === 'Shared Library') return { params: { jsCode: candLibRaw } };
      if (nm === 'Init Seats') return { first: () => ({ json: seats }) };
      if (nm === 'Resolve Seats') return { first: () => ({ json: {} }) };
      if (nm === 'Retrieve Held Conclusions') return { all: () => [] };
      throw new Error('Unexpected $(' + nm + ')');
    };
    const sandbox = {
      $,
      $execution: { customData: { set: () => {} } },
      gs: null,
    };
    // Build Retrieve Guards & Topic mock? Wait — check Init_with_Guards.js `R.gt`, `R.tt`, `R.gl`: Resolve Seats returns `gl`, `gt`, `tt`!
    const $2 = (nm) => nm === 'Resolve Seats' ? { first: () => ({ json: { gt: 'GUARD', tt: 'TOPIC', gl: [] } }) } : $(nm);
    return vm.runInNewContext(`(function(){ const $=__get$; ${code} })()`, { __get$: $2, $execution: { customData: { set: () => {} } } })[0].json;
  }

  const baseOrc = runIG(igBaseCode, 'oracle', 'plain');
  const candOrc = runIG(igCandCode, 'oracle', 'plain');
  const basePlain = runIG(igBaseCode, 'plain', 'scholar');
  const candPlain = runIG(igCandCode, 'plain', 'scholar');

  check('P8 Oracle receives 4a-4d rules in dsys',
    candOrc.dsys.includes('SOURCE, CONNECTIVE, BAR, AND GUARD DISCIPLINE.') &&
    candOrc.dsys.includes('Answer a clause naming a source ("of", ek) as a source from served rows before any title reading is laid.') &&
    candOrc.dsys.includes('Read a connective ("for", "therefore") first with the clauses it follows in its own verse; lay any reach to an earlier verse as [L4] with two lower layers shown.') &&
    candOrc.dsys.includes('Answer a bar pressed on a link with rows naming that bar and rows of the same book answering it, not a neighboring grant.') &&
    candOrc.dsys.includes("Where a served guard fixes a word's sense, do not quote a sense the guard rules out without setting the row that establishes the guard's sense in the same sentence."));
  check('P8 Plain challenger under (oracle def, scholar chal): csys delta == +0 chars', candOrc.csys === baseOrc.csys);
  check('P8 Plain debater / scholar / single judge: dsys, csys, and fref all +0 chars',
    candPlain.dsys === basePlain.dsys && candPlain.csys === basePlain.csys && candPlain.fref === basePlain.fref && candOrc.fref === baseOrc.fref);

  const iStart = candOrc.dsys.indexOf('SOURCE, CONNECTIVE');
  const iEnd = candOrc.dsys.indexOf('in the same sentence.', iStart) + 'in the same sentence.'.length;
  const delta = candOrc.dsys.slice(iStart, iEnd);
  const topicWords = /\b(?:mary|joseph|david|jechonias|coniah|zerubbabel|jesus|christ|virgin|signet|matthew|luke|isaiah|jeremiah|haggai|acts|romans|hebrews|galatians|exodus|genesis|psalms|corinthians)\b/i;
  check('P8 Ruling 383 topic neutrality: 0 topic words in added text', iStart > 0 && delta.length > 100 && !topicWords.test(delta), delta);
}

console.log(`\nREV43 VM SUMMARY: ${passed} PASSED, ${failed} FAILED (total assertions: ${passed + failed})`);
process.exit(failed > 0 ? 1 : 0);
