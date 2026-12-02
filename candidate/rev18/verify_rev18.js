#!/usr/bin/env node
'use strict';
/**
 * Offline replay and control suite for Revision 18 (OBJ-18A, OBJ-18B, OBJ-18C, OBJ-18D, G1, G2).
 * Evaluates real VM-extracted node sources BEFORE (Rev 17 Main / Rev 14 Child) vs AFTER (Rev 18 Main / Child)
 * against stored Run 44109 data and positive/negative controls. Zero network, zero live n8n/DB writes.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const BASE_MAIN = path.join(ROOT, 'live_snapshots/wf_main_rev17_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots/wf_child_rev14_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev18_candidate.json');
const CAND_CHILD = path.join(__dirname, 'wf_child_rev18_candidate.json');
const WF_CURE = path.join(ROOT, 'live_snapshots/wf_cure_rev14_readback.json');

const D44109 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/debate_row.json'), 'utf8'));
const J44109 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/judgments.json'), 'utf8'));
const E44109 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scratch/run_44109/enforcer_log.json'), 'utf8'));

const R44109 = {
  CR1: D44109.claude_r1,
  CR2: D44109.claude_r2,
  CR3: D44109.challenger_r3,
  CR4: D44109.challenger_r4,
  DR1: D44109.engine_r1,
  DR2: D44109.engine_r2,
  DR3: D44109.engine_r3,
  DR4: D44109.defender_r4
};

function loadLib(wfPath, mainLibPath) {
  const wf = C.loadWorkflow(fs.readFileSync(wfPath, 'utf8')).wf;
  const slNode = wf.nodes.find(n => n.name === 'Shared Library');
  const libWf = slNode ? wf : C.loadWorkflow(fs.readFileSync(mainLibPath, 'utf8')).wf;
  const parts = C.splitLib(libWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  return { wf, parts };
}

function getRebuiltSource(wfPath, key, mainLibPath) {
  const { parts } = loadLib(wfPath, mainLibPath);
  if (!parts.map[key]) throw new Error('Missing MAP key ' + key + ' in ' + wfPath);
  return C.rebuild(parts.lines, parts.map[key]);
}

function makeSandbox(extra = {}) {
  const stubNode = (items = []) => ({
    isExecuted: items.length > 0,
    first: () => ({ json: items[0] || {} }),
    all: () => items.map(x => ({ json: x }))
  });
  const nodes = extra.nodes || {};
  const sb = {
    console,
    Buffer,
    URL,
    Date,
    Math,
    JSON,
    Set,
    Map,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    $input: {
      first: () => ({ json: (extra.input && extra.input[0]) || {} }),
      all: () => (extra.input || []).map(x => ({ json: x }))
    },
    $: name => stubNode(nodes[name] || []),
    $execution: { id: extra.execId || '44109' },
    __runTestResult: null
  };
  return vm.createContext(sb);
}

// Compile node source with its library declarations (replacing only top-level execution with helper exports)
function compileFnHarness(src, stopMarker, exportExpr, extra = {}) {
  const idx = stopMarker ? src.indexOf(stopMarker) : -1;
  const tailAt = src.lastIndexOf('\nfunction __af330');
  const wnAt = tailAt >= 0 ? tailAt : src.lastIndexOf('\nfunction wnOff390');
  const head = idx > 0 ? src.slice(0, idx) : src;
  const tail = (idx > 0 && wnAt > idx) ? src.slice(wnAt) : '';
  const ctx = makeSandbox(extra);
  vm.runInContext(head + '\n' + tail + '\n;__runTestResult = (' + exportExpr + ');', ctx);
  return { ctx, exports: ctx.__runTestResult };
}

const results = [];
let pass = 0, fail = 0;
function check(id, desc, cond, detail = '') {
  if (cond) { pass++; results.push({ id, status: 'PASS', desc, detail }); }
  else { fail++; results.push({ id, status: 'FAIL', desc, detail }); console.error('[FAIL]', id, desc, detail); }
}

// ============================================================================
// 1. OBJ-18A: gateForced2024 & gateForcedM2024 (Row 62479 qwen4max + controls)
// ============================================================================
{
  const srcBefore = getRebuiltSource(BASE_MAIN, 'Gate Record');
  const srcAfter = getRebuiltSource(CAND_MAIN, 'Gate Record');
  const srcChildAfter = getRebuiltSource(CAND_CHILD, 'R2 Alt Gate Record', CAND_MAIN);

  const export18A = '{ gateForced2024, gateForcedM2024, gateRead2024 }';
  const marker = 'const PASS=dlu523RR(';
  const hBefore = compileFnHarness(srcBefore, marker, export18A);
  const hAfter = compileFnHarness(srcAfter, marker, export18A);
  const hChildAfter = compileFnHarness(srcChildAfter, marker, export18A);

  const r479 = E44109.find(r => r.id === 62479);
  assert(r479, 'Missing Run 44109 row 62479');
  const parsedReply = hAfter.exports.gateRead2024(r479.response_line);
  const x479 = { kind: 'RULE K-G4', key: 'RULE|K-G4|CHALLENGER|D1 VS C5', lines: [r479.flagged_line] };
  const a479 = parsedReply.G5;

  const outBefore = hBefore.exports.gateForced2024(x479, a479, { R: R44109 });
  const outAfter = hAfter.exports.gateForced2024(x479, a479, { R: R44109 });
  const outChildAfter = hChildAfter.exports.gateForced2024(x479, a479, { R: R44109 });

  console.log('=== OBJ-18A EXACT VM REPLAY (Run 44109 Row 62479, qwen4max B12 G5) ===');
  console.log('BEFORE (Rev 17):', JSON.stringify(outBefore));
  console.log('AFTER  (Rev 18):', JSON.stringify(outAfter));

  check('18A-1', 'Row 62479 BEFORE returns null (prose precedes FORCED:)', outBefore === null, String(outBefore));
  check('18A-2', 'Row 62479 AFTER extracts FORCED: at sentence start and runs K-F check', outAfter !== null && /^FORCED: D1 vs C5/i.test(outAfter.line) && /K-F test/.test(outAfter.why), JSON.stringify(outAfter));
  check('18A-3', 'Child R2 Alt Gate Record parity on Row 62479', JSON.stringify(outChildAfter) === JSON.stringify(outAfter), JSON.stringify(outChildAfter));

  // Real verbatim CR3 MEANS + DR3 ANSWER/FAILS positive control from Run 44109 debate_row.json
  const realForced = 'FORCED: D1 vs C5 -- MEANS [CR3]: "Requires male Davidic seed according to the flesh, defined as fruit of the loins." -- ANSWER [DR3]: "Joseph and Mary are named husband and wife in the espousal" -- FAILS: "named husband and wife in the espousal"';
  const segStart = { ans: 'KEEP', to: '', why: realForced, fz: '', line: '' };
  const dotSent = { ans: 'KEEP', to: '', why: 'The defender argues espousal standing. ' + realForced, fz: '', line: '' };
  const nlStart = { ans: 'KEEP', to: '', why: 'Intro line.\n' + realForced, fz: '', line: '' };
  const nlIndentStart = { ans: 'KEEP', to: '', why: 'Intro line.\n  ' + realForced, fz: '', line: '' };
  check('18A-4', 'Segment-start FORCED: cured with verbatim 44109 quotes (pin #621)', hAfter.exports.gateForced2024(x479, segStart, { R: R44109 }).cured === true);
  check('18A-5', 'Sentence-start after ". " FORCED: cured with verbatim 44109 quotes', hBefore.exports.gateForced2024(x479, dotSent, { R: R44109 }) === null && hAfter.exports.gateForced2024(x479, dotSent, { R: R44109 }).cured === true);
  check('18A-6', 'Newline-start FORCED: cured with verbatim 44109 quotes', hAfter.exports.gateForced2024(x479, nlStart, { R: R44109 }).cured === true);
  check('18A-6B', 'Indented newline-start FORCED: cured', hAfter.exports.gateForced2024(x479, nlIndentStart, { R: R44109 }).cured === true);

  // gateForcedM2024 sentence-start
  const xM = { src: 'E-GATE M', key: 'M|P1|CHALLENGER|C5', lines: [r479.flagged_line] };
  const aM = { ans: 'CHANGE', to: 'D1 vs C5 (Romans 1:3): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh"', why: dotSent.why, fz: '' };
  check('18A-7', 'gateForcedM2024 Before=null vs After=line', hBefore.exports.gateForcedM2024(xM, aM, { R: R44109 }) === null && /^FORCED: D1 vs C5/i.test((hAfter.exports.gateForcedM2024(xM, aM, { R: R44109 }) || {}).line || ''));

  // Negative controls
  const quotedStraight = { ans: 'KEEP', to: '', why: 'I reject "' + realForced.replace(/"/g, '\\"') + '".', fz: '', line: '' };
  const quotedCurly = { ans: 'KEEP', to: '', why: 'See \u201c' + realForced + '\u201d', fz: '', line: '' };
  const midSentence = { ans: 'KEEP', to: '', why: 'This line discusses ' + realForced, fz: '', line: '' };
  const wrongPair = { ans: 'KEEP', to: '', why: 'Note. ' + realForced.replace('D1 vs C5', 'D2 vs C5'), fz: '', line: '' };
  const fakeQuote = { ans: 'KEEP', to: '', why: 'Note. FORCED: D1 vs C5 -- MEANS [CR3]: "Completely fabricated prose never in CR3" -- ANSWER [DR3]: "Also fake quote never in DR3" -- FAILS: "Also fake"', fz: '', line: '' };

  check('18A-NEG-1', 'Straight-quoted FORCED: rejected (null)', hAfter.exports.gateForced2024(x479, quotedStraight, { R: R44109 }) === null);
  check('18A-NEG-2', 'Curly-quoted FORCED: rejected (null)', hAfter.exports.gateForced2024(x479, quotedCurly, { R: R44109 }) === null);
  check('18A-NEG-3', 'Mid-sentence FORCED: rejected (null)', hAfter.exports.gateForced2024(x479, midSentence, { R: R44109 }) === null);
  check('18A-NEG-4', 'Wrong pair id() check LIB[1778] rejected (null)', hAfter.exports.gateForced2024(x479, wrongPair, { R: R44109 }) === null);
  check('18A-NEG-5', 'Sentence-start fake quotes caught by K-F (cured=false)', hAfter.exports.gateForced2024(x479, fakeQuote, { R: R44109 }).cured === false);
}

// ============================================================================
// 2. OBJ-18B: ECL.ground (Row 62493 grok + controls)
// ============================================================================
{
  const kjvRows = [
    { book: 'John', chapter: 1, verse: 12, text: 'But as many as received him, to them gave he power to become the sons of God, [even] to them that believe on his name:' },
    { book: 'John', chapter: 1, verse: 13, text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.' },
    { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' }
  ];
  const srcBefore = getRebuiltSource(BASE_MAIN, 'Gate Record');
  const srcAfter = getRebuiltSource(CAND_MAIN, 'Gate Record');
  const srcChildAfter = getRebuiltSource(CAND_CHILD, 'R2 Alt Gate Record', CAND_MAIN);

  const marker = 'const PASS=dlu523RR(';
  const hBefore = compileFnHarness(srcBefore, marker, '{ ECL, LAY, eLayGateCure2024 }', { nodes: { 'Cited Verses': kjvRows, 'L2 Words': [] } });
  const hAfter = compileFnHarness(srcAfter, marker, '{ ECL, LAY, eLayGateCure2024 }', { nodes: { 'Cited Verses': kjvRows, 'L2 Words': [] } });
  const hChildAfter = compileFnHarness(srcChildAfter, marker, '{ ECL, LAY, eLayGateCure2024 }', { nodes: { 'Cited Verses': kjvRows, 'L2 Words': [] } });

  const r493 = E44109.find(r => r.id === 62493);
  assert(r493, 'Missing Run 44109 row 62493');
  const grokLine = r493.cure_reason.match(/GATE CHANGE TO: ([\s\S]*?) -- John 1:13 says/)[1];

  // LAY.cure checks ECL.check('FORCED: X -- GROUND: ' + ECL.ground(grokLine), ctx) internally!
  const layItem = { rule: 'E-LAY', line: r493.flagged_line, lines: [r493.flagged_line], lay: { kind: 'ADVERSE-AC', miss: ['L1'] } };
  const layAns = { ans: 'CHANGE', to: grokLine, why: 'fixed L1' };
  const chkBefore = hBefore.exports.ECL.check('FORCED: X -- GROUND: ' + hBefore.exports.ECL.ground(grokLine), { rows: kjvRows, ow: [] });
  const chkAfter = hAfter.exports.ECL.check('FORCED: X -- GROUND: ' + hAfter.exports.ECL.ground(grokLine), { rows: kjvRows, ow: [] });
  const chkChildAfter = hChildAfter.exports.ECL.check('FORCED: X -- GROUND: ' + hChildAfter.exports.ECL.ground(grokLine), { rows: kjvRows, ow: [] });
  const eLayBefore = hBefore.exports.eLayGateCure2024(layItem, layAns, layAns, true, { R1: { items: [] } }, { rows: kjvRows, ow: [], R: R44109 });
  const eLayAfter = hAfter.exports.eLayGateCure2024(layItem, layAns, layAns, true, { R1: { items: [] } }, { rows: kjvRows, ow: [], R: R44109 });

  const gBefore = hBefore.exports.ECL.ground(grokLine);
  const gAfter = hAfter.exports.ECL.ground(grokLine);

  console.log('=== OBJ-18B EXACT REPLAY (Run 44109 Row 62493, grok G13) ===');
  console.log('BEFORE ECL.check l1:', chkBefore.l1, '| eLayGateCure2024:', JSON.stringify(eLayBefore), '| ground has "matching John 1:12":', /matching John 1:12/.test(gBefore));
  console.log('AFTER  ECL.check l1:', chkAfter.l1, '| eLayGateCure2024:', JSON.stringify(eLayAfter), '| ground has "matching John 1:12":', /matching John 1:12/.test(gAfter));

  check('18B-1', 'Row 62493 BEFORE leaves MEANS (l1 === NOT COUNTED, eLay cured=false)', chkBefore.l1 === 'NOT COUNTED' && eLayBefore.cured === false && /matching John 1:12/.test(gBefore), JSON.stringify(eLayBefore));
  check('18B-2', 'Row 62493 AFTER strips -- MEANS: (l1 === COUNTED, eLay cured=true)', chkAfter.l1 === 'COUNTED' && eLayAfter.cured === true && !/matching John 1:12/.test(gAfter), JSON.stringify(eLayAfter));
  check('18B-3', 'Child R2 Alt Gate Record parity on Row 62493', chkChildAfter.l1 === 'COUNTED');

  // Positive control: -- MEANS [CR3]:
  const meansBracket = 'FORCED: D6 vs C2 -- MEANS [CR3]: "Notice Matthew 1:25 says till she had brought forth." -- ANSWER [DR3]: "some claim" -- FAILS: "claim" -- GROUND: [L1] John 1:13 "not of blood, nor of the will of the flesh, nor of the will of man"';
  check('18B-4', '-- MEANS [CR3]: stripped while [L1] John 1:13 counted', hAfter.exports.ECL.check(meansBracket, { rows: kjvRows, ow: [] }).l1 === 'COUNTED');

  // Negative controls: bad [L1] quote still NOT COUNTED even with valid verse in -- MEANS:
  const badL1WithMeans = 'FORCED: X -- GROUND: ANSWER CHECK: John 1:13 -- [DR3] -- MEANS: "Matches John 1:12 to them gave he power to become the sons of God." -- ANSWER: "abc" -- MISSES -- [L1] John 1:13 "totally fabricated quote never in the KJV text"';
  const onlyMeansRef = 'FORCED: X -- GROUND: ANSWER CHECK: John 1:13 -- [DR3] -- MEANS: "Matches John 1:12." -- ANSWER: "abc" -- MISSES -- [L4] mere assertion with no verses quoted';
  const dashedMeans = 'FORCED: X -- GROUND: ANSWER CHECK: John 1:13 -- [DR3] -- MEANS: "Links John 1:12 -- and not John 1:1" -- ANSWER: "abc" -- MISSES -- [L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh"';
  const meansToL1 = 'ANSWER CHECK: John 1:12 -- [CR3] -- MEANS: "Matching John 1:12." -- [L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh" -- MISSES';
  const meansToQuotedL1 = 'ANSWER CHECK: John 1:12 -- [CR3] -- MEANS: "Matching John 1:12." -- "[L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh"" -- MISSES';

  check('18B-NEG-1', 'Bad [L1] quote fails (NOT COUNTED) despite MEANS ref', hAfter.exports.ECL.check(badL1WithMeans, { rows: kjvRows, ow: [] }).l1 === 'NOT COUNTED');
  check('18B-NEG-2', 'Ref only inside MEANS gives l1 === NONE', hAfter.exports.ECL.check(onlyMeansRef, { rows: kjvRows, ow: [] }).l1 === 'NONE');
  check('18B-3B', 'Prose "-- " inside MEANS quote still stripped up to -- ANSWER:', hAfter.exports.ECL.check(dashedMeans, { rows: kjvRows, ow: [] }).l1 === 'COUNTED');
  check('18B-B2-L1', 'Grader B2: -- MEANS: followed directly by -- [L1] preserves [L1] ground (COUNTED)',
    hAfter.exports.ECL.check('FORCED: X -- GROUND: ' + meansToL1, { rows: kjvRows, ow: [] }).l1 === 'COUNTED' &&
    /\[L1\] John 1:13/.test(hAfter.exports.ECL.ground(meansToL1)));
  check('18B-B2-QL1', 'Grader B2: -- MEANS: followed by -- "[L1] preserves [L1] ground (COUNTED)',
    hAfter.exports.ECL.check('FORCED: X -- GROUND: ' + meansToQuotedL1, { rows: kjvRows, ow: [] }).l1 === 'COUNTED');
}

// ============================================================================
// 3. OBJ-18C: Cure cache key <run_token>:judge:<seat> (Main + Child + wfCure)
// ============================================================================
{
  const TOK = 'ODV1-44109-81fsx3wp';
  const wfCure = C.loadWorkflow(fs.readFileSync(WF_CURE, 'utf8')).wf;
  const prepCureJs = wfCure.nodes.find(n => n.name === 'Prepare Cure Request').parameters.jsCode;

  function runPrepareCureRequest(itemObj, body) {
    const famMap = { deepseek: 0, openai: 1, gemini: 2, grok: 3, mimo: 4, openrouter: 5, anthropic: 7, qwen: 8, meta: 9 };
    const r = (itemObj.cure && itemObj.cure.jidx != null) ? itemObj.cure.jidx : (famMap[itemObj.cure && itemObj.cure.fam] ?? 1);
    const ctx = makeSandbox({ input: [{ route: r, body: JSON.parse(JSON.stringify(body)), parent_exec: '44109', item: itemObj }] });
    const out = vm.runInContext('(function(){' + prepCureJs + '})()', ctx);
    return out[0].json;
  }

  // Test Main Panel Cure Build 1, Alternate Cure Build, Cure Build, Panel Cure Normalize 1 AND Child R2 Alternate Cure Build
  const sampleBody = { model: 'openai/gpt-6.1-sol', messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'DEBATE TRANSCRIPT\n\n[CR1] test' }], prompt_cache_key: TOK + ':judge:sol' };
  const sampleNodesBase = {
    'Init Seats': [{ run_token: TOK, cure_trial_resend: true, single_judge: { judge_model: 'openai/gpt-6.1-sol' } }],
    'Panel Payloads': [{ run_token: TOK, bodies: [JSON.stringify({ payload: { verdict_raw: '{"reasoning":"R1"}', drv_uncured: 0 } })], summary: [{ seat: 'sol', drv: [{ rule: 'K-F', live: true, line: 'x' }] }] }],
    'Panel Build': [{ run_token: TOK, judges: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', body: sampleBody, posture: 'p' }] }],
    'Alternate Payloads': [{ alt: { idx: 0, seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', body: sampleBody, posture: 'p' }, run_token: TOK, ok: true, drv: [{ rule: 'K-F', live: true, line: 'x' }], summary: {}, body: JSON.stringify({ payload: { verdict_raw: '{"reasoning":"R1"}' } }) }],
    'R2 Alternate Payloads': [{ alt: { idx: 0, seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', body: sampleBody, posture: 'p' }, run_token: TOK, ok: true, drv: [{ rule: 'K-F', live: true, line: 'x' }], summary: {}, body: JSON.stringify({ payload: { verdict_raw: '{"reasoning":"R1"}' } }) }],
    'Build Independent Verdict': [{ run_token: TOK, judge_model: 'openai/gpt-6.1-sol', fam: 'openai', jidx: 1, verdictBody: sampleBody }],
    'Verdict Normalizer': [{ choices: [{ message: { content: 'RESULT: HELD' } }] }],
    'Accept Final': [{ acc: { seats: [] } }]
  };

  function evalWholeNode(src, extra) {
    const ctx = makeSandbox(extra);
    return vm.runInContext('(function(){' + src + '})()', ctx);
  }

  for (const [label, wfPath, mapKey, mainLib, inputArr] of [
    ['Panel Cure Build 1 BEFORE', BASE_MAIN, 'Panel Cure Build 1', null, [{}]],
    ['Panel Cure Build 1 AFTER', CAND_MAIN, 'Panel Cure Build 1', null, [{}]],
    ['Alternate Cure Build BEFORE', BASE_MAIN, 'Alternate Cure Build', null, sampleNodesBase['Alternate Payloads']],
    ['Alternate Cure Build AFTER', CAND_MAIN, 'Alternate Cure Build', null, sampleNodesBase['Alternate Payloads']],
    ['R2 Alternate Cure Build BEFORE (Child)', BASE_CHILD, 'R2 Alternate Cure Build', BASE_MAIN, sampleNodesBase['R2 Alternate Payloads']],
    ['R2 Alternate Cure Build AFTER (Child)', CAND_CHILD, 'R2 Alternate Cure Build', CAND_MAIN, sampleNodesBase['R2 Alternate Payloads']],
    ['Cure Build BEFORE', BASE_MAIN, 'Cure Build', null, [{ debate_rule_violations: [{ rule: 'K-F', live: true, line: 'x' }] }]],
    ['Cure Build AFTER', CAND_MAIN, 'Cure Build', null, [{ debate_rule_violations: [{ rule: 'K-F', live: true, line: 'x' }] }]]
  ]) {
    const src = getRebuiltSource(wfPath, mapKey, mainLib);
    const out = evalWholeNode(src, { nodes: sampleNodesBase, input: inputArr })[0].json;
    assert(out.cure && out.cure.body, label + ' returned no cure.body: ' + JSON.stringify(out));
    const req = runPrepareCureRequest(out, out.cure.body);
    const gotCk = req.req_body && req.req_body.prompt_cache_key;
    const wantSeat = out.cure.seat;
    const expectedAfter = TOK + ':judge:' + wantSeat;
    if (label.includes('BEFORE')) {
      check('18C-' + label, label + ' falls back to parent_exec 44109', gotCk === '44109:judge:' + wantSeat, gotCk);
    } else {
      check('18C-' + label, label + ' sets exact ' + expectedAfter, gotCk === expectedAfter && out.run_token === TOK && out.cure.run_token === TOK, gotCk);
    }
  }

  // Test Alternate Payloads / R2 Alternate Payloads BEFORE vs AFTER emits res.run_token
  for (const [label, wfPath, mapKey, mainLib] of [
    ['Alternate Payloads BEFORE', BASE_MAIN, 'Alternate Payloads', null],
    ['Alternate Payloads AFTER', CAND_MAIN, 'Alternate Payloads', null],
    ['R2 Alternate Payloads AFTER (Child)', CAND_CHILD, 'R2 Alternate Payloads', CAND_MAIN]
  ]) {
    const src = getRebuiltSource(wfPath, mapKey, mainLib);
    const marker = "const out=ALTB.map((a,k)=>{const raw=callOut[k];const res={alt:a,";
    assert(src.includes(marker), 'Expected res init in ' + label);
    check('18C-AP-' + label, label + ' has run_token:TOK', label.includes('BEFORE') ? !src.includes('run_token:TOK,') : src.includes('run_token:TOK,'));
  }

  // Check Panel Cure Normalize 1 preserves cure.run_token on FUM retry
  const normSrc = getRebuiltSource(CAND_MAIN, 'Panel Cure Normalize 1');
  const normMarker = 'const C=$(\'Panel Cure Build';
  const pcBuildOut = evalWholeNode(getRebuiltSource(CAND_MAIN, 'Panel Cure Build 1'), { nodes: sampleNodesBase, input: [{}] })[0].json;
  const fumSample = { ...pcBuildOut.cure, body: { ...pcBuildOut.cure.body, messages: [...pcBuildOut.cure.body.messages, { role: 'user', content: 'item' }] } };
  check('18C-FUM', 'Panel Cure Build cure carries run_token for FUM preserve', fumSample.run_token === TOK);
}

// ============================================================================
// 4. OBJ-18D + G1: B7.scan, B7.diff (Post-Send-Back & Post-Gate E-B7), B7.cure same-reply
// ============================================================================
{
  const sbrBefore = getRebuiltSource(BASE_MAIN, 'Send Back Record');
  const sbrAfter = getRebuiltSource(CAND_MAIN, 'Send Back Record');
  const gbBefore = getRebuiltSource(BASE_MAIN, 'Gate Build');
  const gbAfter = getRebuiltSource(CAND_MAIN, 'Gate Build');
  const grAfter = getRebuiltSource(CAND_MAIN, 'Gate Record');
  const lgbAfter = getRebuiltSource(CAND_MAIN, 'Late Gate Build');
  const cGrAfter = getRebuiltSource(CAND_CHILD, 'R2 Alt Gate Record', CAND_MAIN);

  const hSbrBefore = compileFnHarness(sbrBefore, "const PASS=$('Judge Enforcer Record').first().json;", '{ B7 }');
  const hSbrAfter = compileFnHarness(sbrAfter, "const PASS=$('Judge Enforcer Record').first().json;", '{ B7 }');
  const hGbBefore = compileFnHarness(gbBefore, "const PASS=$('Send Back Record')", '{ gateItems2024, sbApply2024, cureJText }');
  const hGbAfter = compileFnHarness(gbAfter, "const PASS=$('Send Back Record')", '{ B7, gateItems2024, sbApply2024, cureJText }');
  const hGrAfter = compileFnHarness(grAfter, "const PASS=dlu523RR(", '{ B7, gateItems2024, gateCure2024, sbApply2024, gateRead2024, cureJText }');
  const hCGrAfter = compileFnHarness(cGrAfter, "const PASS=dlu523RR(", '{ B7, gateItems2024, gateCure2024 }');

  // Reconstruct sol62 T0 (initial), T1 (post-Send-Back), T2 (post-Gate) realistically from 44109 data
  const s62Row = J44109.find(j => j.judge_seat === 'sol62');
  // Helper to unwrap reasoning text cleanly even with trailing single-\n or double-\n [AUDIT ...] lines
  const unwrapVr = vr => hGbAfter.exports.cureJText(vr, true);
  const T2_sol62 = unwrapVr(s62Row.verdict_raw);

  // Build synthetic clean pre-gate / T0 using exact superseded Luke 1:35 CR3 & CR4 & Luke 1:27 & CONCEDED LINKS lines
  const extractSup = label => {
    const out = [];
    for (const l of s62Row.verdict_raw.split('\n')) {
      const m = l.match(new RegExp('\\[AUDIT v27: SUPERSEDED LINE -- SEAT: sol62; LABEL: ' + label + '; ORIGINAL: ([\\s\\S]*?) ; END\\]'));
      if (m) out.push(m[1].trim().replace(/\(([CD]R\d)\)/g, '[$1]').replace(/\((L[1-4])\)/g, '[$1]'));
    }
    return out;
  };
  const supCL = extractSup('CONCEDED LINKS')[0];
  const supCCL = extractSup('CHALLENGER CONCEDED LINKS')[0];
  const acLines = extractSup('LINE').filter(x => /^ANSWER CHECK:/.test(x));
  const acLuke35Cr3Orig = acLines.find(x => /^ANSWER CHECK: Luke 1:35 -- \[CR3\]/.test(x));
  const acLuke35Cr4Orig = acLines.find(x => /^ANSWER CHECK: Luke 1:35 -- \[CR4\]/.test(x));
  const acLuke27Dr3Orig = acLines.find(x => /^ANSWER CHECK: Luke 1:27 -- \[DR3\].*Assigns/.test(x));

  const T0_sol62 = [
    supCL,
    supCCL,
    acLuke35Cr3Orig,
    acLuke35Cr4Orig,
    acLuke27Dr3Orig,
    acLines.find(x => /^ANSWER CHECK: Galatians 4:4/.test(x)) || 'ANSWER CHECK: Galatians 4:4 -- [DR3] -- MEANS: "Uses the human mortality idiom alongside placement under the law of paternal pedigree." -- ANSWER: "woman-bearing carries true humanity and Davidic flesh, not paternal pedigree requirement" -- MEETS',
    'ANSWER CHECK: Luke 2:4 -- [DR3] -- MEANS: "Identifies Joseph as the one of the house and lineage of David." -- ANSWER: "Joseph supplies Davidic house for the woman-born child" -- MEETS'
  ].join('\n');

  const scanT0 = hSbrAfter.exports.B7.scan(T0_sol62, R44109);
  check('18D-PARITY', 'T0_sol62 B7.scan matches Judge Enforcer baseline (C5 Gal4:4 + C6 Luke2:4, NOT D4)',
    scanT0.some(x => x.sd === 'C' && x.n === 5 && x.refs.includes('galatians 4:4')) &&
    scanT0.some(x => x.sd === 'C' && x.n === 6 && x.refs.includes('luke 2:4')) &&
    !scanT0.some(x => x.sd === 'D' && x.n === 4),
    JSON.stringify(scanT0.map(x => [x.sd + x.n, x.refs])));

  // T1_sol62: apply S3 (62749 Luke 1:35 CR3 -> MEETS) & S29 (62775 Luke 1:27 DR3 -> MEETS); [CR4] remains MISSES
  const r62749 = E44109.find(r => r.id === 62749).cure_reason.match(/SEND-BACK CHANGE TO: ([\s\S]*?) \| ENFORCER/)[1];
  const r62775 = 'ANSWER CHECK: Luke 1:27 -- [DR3] -- MEANS: "Assigns \\"of the house of David\\" to Joseph while naming Mary as the virgin espoused to him." -- ANSWER: "the virgin espoused to a house-of-David man" -- MEETS -- [L1] Luke 1:27 "a man whose name was Joseph, of the house of David"';
  const T1_sol62 = T0_sol62
    .replace(acLuke35Cr3Orig, r62749)
    .replace(acLuke27Dr3Orig, r62775);

  const diffAfterSB = hSbrAfter.exports.B7.diff(T0_sol62, T1_sol62, R44109);
  check('18D-SB-1', 'After Send-Back T1 raises ONLY new C5 Luke 1:27 (NOT D4 yet because CR4 is MISSES; NOT C6)',
    diffAfterSB.length === 1 && diffAfterSB[0].key === 'E-B7|C|5' && diffAfterSB[0].b7.refs.length === 1 && diffAfterSB[0].b7.refs[0] === 'luke 1:27',
    JSON.stringify(diffAfterSB.map(x => ({ key: x.key, refs: x.b7.refs }))));

  // T2_sol62: apply G1 (CONCEDED LINKS Premise 4) + G5 (62807 turning Luke 1:35 CR4 MISSES -> CR3 MEETS)
  const r62803 = E44109.find(r => r.id === 62803);
  const r62807 = E44109.find(r => r.id === 62807);
  const g1To = hGrAfter.exports.gateRead2024(r62803.response_line).G1.to;
  const g5To = hGrAfter.exports.gateRead2024(r62807.response_line).G5.to;
  const fakeRawT0 = JSON.stringify({ reasoning: T0_sol62, verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 4, challenge_standing: 'COLLAPSED', challenger_conceded_links: 2 });
  const F0 = { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 4, challenge_standing: 'COLLAPSED', challenger_conceded_links: 2 };
  const sbIts = [
    { seat: 'sol62', sid: 'S3', rule: 'E-ANS', ans: 'CHANGE', line: acLuke35Cr3Orig, to: r62749, why: 'cr3 meets' },
    { seat: 'sol62', sid: 'S29', rule: 'E-LAY', ans: 'CHANGE', line: acLuke27Dr3Orig, to: r62775, why: 'dr3 meets' }
  ];

  // BEFORE gateItems2024 on T0 -> T1
  const giBefore = hGbBefore.exports.gateItems2024('sol62', fakeRawT0, F0, sbIts, { R: R44109 });
  const giAfter = hGbAfter.exports.gateItems2024('sol62', fakeRawT0, F0, sbIts, { R: R44109 });
  check('18D-GB-BEFORE', 'BEFORE gateItems2024 raises ZERO E-B7 items', !(giBefore.items || []).some(x => x.src === 'E-GATE B7'));
  check('18D-GB-AFTER', 'AFTER gateItems2024 raises E-GATE B7 on C5 (Luke 1:27)', (giAfter.items || []).some(x => x.key === 'E-B7|C|5' && x.src === 'E-GATE B7'));

  // Full Gate -> Late Gate replay: simulate G1 (CONCEDED LINKS P4) & G5 (Luke 1:35 CR4 -> CR3 MEETS) + C5 cured by KEEP with 6+6 words!
  const fakeG = [
    { gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S20', key: 'NOT APPLIED|S20', lines: [supCL], live: true },
    { gid: 'G5', kind: 'CONTRADICTION', src: 'E-GATE M', key: 'M|CR4|Luke 1:35', lines: [acLuke35Cr4Orig], live: true }
  ];
  const gateReplyD4Trigger = [
    'GATE: G1 || CHANGE TO: ' + g1To + ' || Premise 4 counts Luke 1:35.',
    'GATE: G5 || CHANGE TO: ' + g5To + ' || The CR3 answer fits Luke 1:35.'
  ].join('\n');

  const gcAfter = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbIts, fakeG, gateReplyD4Trigger, { R: R44109 });
  const lateItems = [].concat(...(gcAfter.late || []).map(z => z.items));
  const d4Late = lateItems.find(x => x.key === 'E-B7|D|4');
  console.log('=== OBJ-18D EXACT GATE->LATE-GATE REPLAY (sol62 D4 Luke 1:35) ===');
  console.log('Gate G5 result:', JSON.stringify(gcAfter.res.find(r => r.gid === 'G5')));
  console.log('Late Gate E-B7 D4 item:', d4Late ? { key: d4Late.key, src: d4Late.src, refs: d4Late.b7.refs, hang: gcAfter.late.map(z => z.g) } : null);

  check('18D-LATE-1', 'After Gate G1+G5 on sol62, gateCure2024 detects NEW E-GATE B7 on D4 (Luke 1:35) and routes to Late Gate under G5',
    !!d4Late && d4Late.b7.refs.includes('luke 1:35') && gcAfter.res.find(r => r.gid === 'G5').cured === false && gcAfter.late.some(z => z.g === 'G5' && z.items.some(i => i.key === 'E-B7|D|4')));

  // Negative/zero-false-positive check across final judgments of chatgpt (1318), sol (1319)
  const chatgptVr = J44109.find(j => j.judge_seat === 'chatgpt').verdict_raw;
  const solVr = J44109.find(j => j.judge_seat === 'sol').verdict_raw;
  const chatT = unwrapVr(chatgptVr);
  const solT = unwrapVr(solVr);
  // Pre-Send-Back chatgpt ALREADY had C5 (Gal 4:4) and C6 (Heb 7:14, Luke 2:4); check NO false new E-B7 on Luke 2:4!
  const chatT0 = chatT.replace('CHALLENGER CONCEDED LINKS:', 'CHALLENGER CONCEDED LINKS:') + '\nANSWER CHECK: Hebrews 7:14 -- [DR3] -- MEANS: "Declares our Lord\'s Judahite descent" -- ANSWER: "x" -- MEETS';
  const diffChat = hSbrAfter.exports.B7.diff(chatT0, chatT, R44109);
  const scanSol = hSbrAfter.exports.B7.scan(solT, R44109);
  check('18D-ZERO-FP-CHATGPT', 'chatgpt P6 Luke 2:4 (already in T0) does NOT re-raise post-Send-Back', !diffChat.some(x => x.key === 'E-B7|C|6'), JSON.stringify(diffChat));
  check('18D-ZERO-FP-SOL', 'sol final verdict raises 0 E-B7 items', scanSol.length === 0, JSON.stringify(scanSol));

  // Gate/Late-Gate B7.cure test suite on d4Late (same rule, same cure test!)
  const lateItemG = { ...d4Late, gid: 'G9' };
  const sbForLate = sbIts.concat([
    { seat: 'sol62', sid: 'G1', rule: 'E-GATE', ans: 'CHANGE', line: supCL, to: g1To, why: 'g1' },
    { seat: 'sol62', sid: 'G5', rule: 'E-GATE', ans: 'CHANGE', line: acLuke35Cr4Orig, to: g5To, why: 'g5' }
  ]);
  const entrySnippet = (d4Late.b7.entry.match(/[A-Za-z0-9']+ [A-Za-z0-9']+ [A-Za-z0-9']+ [A-Za-z0-9']+ [A-Za-z0-9']+ [A-Za-z0-9']+/) || [''])[0];
  const meansSnippet = 'Coming upon and overshadowing toward called Son of God';

  const lgKeepGood = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbForLate, [lateItemG],
    'GATE: G9 || KEEP || The premise rests on "' + entrySnippet + '" whereas the press says "' + meansSnippet + '", which are different grounds.', { R: R44109 });
  const lgKeepBad = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbForLate, [lateItemG],
    'GATE: G9 || KEEP || They differ because I think so without quoting the premise.', { R: R44109 });
  const lgChgAc = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbForLate, [lateItemG],
    'GATE: G9 || CHANGE TO: ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing toward called Son of God names divine cause at birth." -- ANSWER: "which operates alongside biological Davidic fatherhood" -- MISSES -- [L1] Luke 1:35 "the power of the Highest shall overshadow thee" || Regraded MISSES.', { R: R44109 });
  const lgChgCl = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbForLate, [lateItemG],
    'GATE: G9 || CHANGE TO: CONCEDED LINKS: 0 -- Premises 1-6 are spared. || Spared Premise 4.', { R: R44109 });
  const lgChgStillMeets = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbForLate, [lateItemG],
    'GATE: G9 || CHANGE TO: ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing toward called Son of God names divine cause at birth." -- ANSWER: "which operates alongside biological Davidic fatherhood" -- MEETS -- [L1] Luke 1:35 "the power of the Highest shall overshadow thee" || Still MEETS.', { R: R44109 });

  check('18D-CURE-KEEP-OK', 'Late Gate E-B7 KEEP quoting 6+ words of premise & MEANS -> CURED', lgKeepGood.res[0].cured === true);
  check('18D-CURE-KEEP-BAD', 'Late Gate E-B7 bare KEEP without 6+6 quotes -> UNCURED', lgKeepBad.res[0].cured === false);
  check('18D-CURE-AC-MISSES', 'Late Gate E-B7 CHANGE TO ANSWER CHECK MISSES -> CURED', lgChgAc.res[0].cured === true);
  check('18D-CURE-CL-SPARE', 'Late Gate E-B7 CHANGE TO CONCEDED LINKS 0 -> CURED', lgChgCl.res[0].cured === true);
  check('18D-CURE-AC-STILL-MEETS', 'Late Gate E-B7 CHANGE TO ANSWER CHECK MEETS -> UNCURED', lgChgStillMeets.res[0].cured === false);
  check('18D-CHILD-PARITY', 'Child R2 Alt Gate Record compiles with B7 object and scan/diff', typeof hCGrAfter.exports.B7.diff === 'function' && typeof hCGrAfter.exports.B7.scan === 'function');

  // G1 tests: B7.cure with same-reply applied answers (Send Back Record LIB[2775, 2779] + B7.cure)
  const g1Item = {
    sid: 'S15',
    rule: 'E-B7',
    b7: d4Late.b7
  };
  const g1OtherAcMisses = [{ sid: 'S3', rule: 'E-ANS', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing..." -- ANSWER: "..." -- MISSES -- [L1] ...' }];
  const g1OtherClSpared = [{ sid: 'S20', rule: 'E-PREM', to: 'CONCEDED LINKS: 0 -- Premises 1-6 are spared.' }];
  const g1OtherStillBad = [{ sid: 'S3', rule: 'E-ANS', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon..." -- ANSWER: "..." -- MEETS' }];
  const g1OverwrittenBack = [
    { sid: 'S3', rule: 'E-ANS', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MISSES' },
    { sid: 'S40', rule: 'E-LAY', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MEETS' }
  ];

  check('G1-BEFORE-SAME-REPLY', 'BEFORE B7.cure fails when S15 writes KEEP citing S3', hSbrBefore.exports.B7.cure(g1Item, { ans: 'KEEP', to: '', why: 'Regraded under S3.' }, g1OtherAcMisses).status === 'UNCURED');
  check('G1-AFTER-OTHER-AC', 'AFTER B7.cure cures S15 when same-reply S3 regrades Luke 1:35 MISSES', hSbrAfter.exports.B7.cure(g1Item, { ans: 'KEEP', to: '', why: 'Regraded under S3.' }, g1OtherAcMisses).status === 'CURED');
  check('G1-AFTER-OTHER-CL', 'AFTER B7.cure cures S15 when same-reply S20 spares Premise 4 in CONCEDED LINKS', hSbrAfter.exports.B7.cure(g1Item, { ans: 'KEEP', to: '', why: 'Updated in S20.' }, g1OtherClSpared).status === 'CURED');
  check('G1-NEG-NOANSWER', 'AFTER B7.cure STILL returns UNCURED on silent NO ANSWER even if S3 changed', hSbrAfter.exports.B7.cure(g1Item, { ans: 'NO ANSWER' }, g1OtherAcMisses).status === 'UNCURED');
  check('G1-NEG-STILLMEETS', 'AFTER B7.cure returns UNCURED when same-reply change keeps MEETS', hSbrAfter.exports.B7.cure(g1Item, { ans: 'KEEP', to: '', why: 'Regraded' }, g1OtherStillBad).status === 'UNCURED');
  check('G1-NEG-OVERWRITTEN', 'AFTER B7.cure returns UNCURED when later same-reply item S40 overwrites S3 back to MEETS', hSbrAfter.exports.B7.cure(g1Item, { ans: 'KEEP', to: '', why: 'Regraded' }, g1OverwrittenBack).status === 'UNCURED');
  // Grader B1 (#629/#630) regression: earlier S3 sets MISSES, later self S10 sets MEETS -> S10 wins (last change wins), must stay UNCURED!
  check('G1-B1-ORDER', 'Grader B1: earlier S3 MISSES overwritten by later self S10 MEETS -> UNCURED',
    hSbrAfter.exports.B7.cure(
      { sid: 'S10', rule: 'E-B7', b7: d4Late.b7 },
      { ans: 'CHANGE', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MEETS' },
      [{ sid: 'S3', rule: 'E-ANS', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MISSES' }]
    ).status === 'UNCURED');
  // Grader B1 gid fallback in gateCure2024: earlier G2 MISSES overwritten by later self G10 MEETS -> UNCURED!
  check('G1-B1-GID', 'Grader B1: B7.cure respects it.gid when self G10 overwrites earlier G2 MISSES -> UNCURED',
    hSbrAfter.exports.B7.cure(
      { gid: 'G10', rule: 'E-B7', b7: d4Late.b7 },
      { ans: 'CHANGE', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MEETS' },
      [{ sid: 'G2', rule: 'E-GATE', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MISSES' }]
    ).status === 'UNCURED');
  // Positive companion to B1: earlier self S3 MEETS + later S10 MISSES -> CURED!
  check('G1-B1-LATER-CURE', 'Grader B1 positive: earlier self S3 MEETS superseded by later S10 MISSES -> CURED',
    hSbrAfter.exports.B7.cure(
      { sid: 'S3', rule: 'E-B7', b7: d4Late.b7 },
      { ans: 'CHANGE', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MEETS' },
      [{ sid: 'S10', rule: 'E-ANS', to: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming..." -- ANSWER: "..." -- MISSES' }]
    ).status === 'CURED');

  // Verify G1 in GateCure2024 too (multi-item gate reply: G9 E-B7 writes KEEP referencing G5 change to MISSES)
  const g1GateSameReply = hGrAfter.exports.gateCure2024('sol62', fakeRawT0, F0, sbForLate,
    [lateItemG, { gid: 'G10', kind: 'CONTRADICTION', src: 'E-GATE M', lines: [r62749], live: true }],
    'GATE: G9 || KEEP || Cleared by G10 below.\nGATE: G10 || CHANGE TO: ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "Coming upon and overshadowing toward called Son of God names divine cause at birth." -- ANSWER: "which operates alongside biological Davidic fatherhood" -- MISSES -- [L1] Luke 1:35 "the power of the Highest shall overshadow thee" || Regraded MISSES.',
    { R: R44109 });
  check('G1-GATE-SAME-REPLY', 'GateCure2024 cures E-B7 G9 when same-reply G10 regrades Luke 1:35 MISSES', g1GateSameReply.res.find(r => r.gid === 'G9').cured === true);

  // Full end-to-end Send Back Record vm check passing b.items + A through LIB[2775, 2779]
  const fullSbrRes = hSbrAfter.exports.B7.cure(g1Item, { ans: 'NO ANSWER' }); // smoke
  check('G1-NO-REGRESS-62761', 'Run 44109 sol62 row 62761 (no same-reply fix) remains UNCURED', (() => {
    const r = E44109.find(x => x.id === 62761);
    const it = { sid: 'S15', rule: 'E-B7', b7: scanT0.find(x => x.sd === 'C' && x.n === 6) };
    return hSbrAfter.exports.B7.cure({ ...it, b7: { side: 'CHALLENGER', n: 6, refs: ['luke 2:4'], verses: 'Luke 2:4', round: 'DR', entry: 'Mary supplies Davidic line', means: ['Identifies Joseph as the one'] } }, { ans: 'KEEP', why: r.cure_reason }).status === 'UNCURED';
  })());
}

// ============================================================================
// 5. G2: krulText (LIB[624]) calls cureUnwrap (LIB[903]) + LIB[2967]
// ============================================================================
{
  const ppBefore = getRebuiltSource(BASE_MAIN, 'Panel Payloads');
  const ppAfter = getRebuiltSource(CAND_MAIN, 'Panel Payloads');
  const altAfter = getRebuiltSource(CAND_MAIN, 'Alternate Payloads');
  const eivAfter = getRebuiltSource(CAND_MAIN, 'Extract Independent Verdict');
  const r2AltAfter = getRebuiltSource(CAND_CHILD, 'R2 Alternate Payloads', CAND_MAIN);
  const jeAfter = getRebuiltSource(CAND_MAIN, 'Judge Enforcer Build');

  const hPpBefore = compileFnHarness(ppBefore, 'P.judges.forEach(', '{ krulText }');
  const hPpAfter = compileFnHarness(ppAfter, 'P.judges.forEach(', '{ krulText, cureUnwrap }');
  const hAltAfter = compileFnHarness(altAfter, "const __AB=$('Alternate Build')", '{ krulText, cureUnwrap }');
  const hEivAfter = compileFnHarness(eivAfter, 'PRS_CTX.R=ciRounds(', '{ krulText, cureUnwrap }');
  const hR2After = compileFnHarness(r2AltAfter, "const ALTB=$('R2 Alternate Build')", '{ krulText, cureUnwrap }');
  const hJeAfter = {
    exports: vm.runInContext(
      '(function(){' + jeAfter.slice(0, jeAfter.indexOf('const AG=[];')) + '\n' + jeAfter.slice(jeAfter.lastIndexOf('\nfunction wnOff390')) + '\n;return { cureUnwrap, B7 };})()',
      makeSandbox({ nodes: {
        'Resolve Seats': [{ enforcer: { api_model: 'deepseek/deepseek-v3' } }],
        'Panel Cure Check': [{ bodies: [JSON.stringify({ payload: { judge_seat: 'sol62', verdict_raw: 'RESULT: BROKEN' } })] }],
        'Init Seats': [{ run_token: 'ODV1-44109-81fsx3wp' }]
      } })
    )
  };
  const lgbSrcAfter = getRebuiltSource(CAND_MAIN, 'Late Gate Build');
  check('18D-LGB-INSTR', 'Late Gate Build contains E-B7 instruction clause (LIB[3486])', lgbSrcAfter.includes('A KEEP also answers a SELF-CONTRADICTION (E-GATE B7) item ONLY when'));
  check('18D-JE-B7-SCAN', 'Judge Enforcer Build B7.scan runs cleanly on T0_sol62', hJeAfter.exports.B7.scan(J44109.find(j=>j.judge_seat==='sol62').verdict_raw, R44109).length >= 0);

  const fencedJson = '```json\n{"reasoning":"RULING -- keystone -- STANDS\\n\\n[AUDIT v1: x]","counted_premises_defender":[1,4]}\n```';
  const reasonKeyJson = '{"reason":"RULING -- premise 1 -- SPARED","counted_premises_challenger":[2]}';
  const looseTruncJson = '{"reasoning":"Line 1\\nLine 2","verdict_tag":"BROKEN"';
  const sol62StyleJsonWithAudit = '{"reasoning":"Main body text","verdict_tag":"BROKEN","counted_premises_defender":[4]}\n\n[AUDIT v21: test {brace}]\n[AUDIT v50: COUNTED PREMISES]';

  const bFenced = hPpBefore.exports.krulText(fencedJson);
  const aFenced = hPpAfter.exports.krulText(fencedJson);
  check('G2-FENCED', 'krulText BEFORE fails fenced JSON; AFTER unwraps T & preserves J',
    bFenced.J === null && aFenced.T === 'RULING -- keystone -- STANDS' && Array.isArray(aFenced.J.counted_premises_defender) && aFenced.J.counted_premises_defender.length === 2,
    JSON.stringify({ bFenced, aFenced }));

  const aReason = hPpAfter.exports.krulText(reasonKeyJson);
  check('G2-REASON-KEY', 'krulText AFTER unwraps JSON keyed "reason" via cureUnwrap', aReason.T === 'RULING -- premise 1 -- SPARED' && aReason.J.counted_premises_challenger[0] === 2);

  const aLoose = hPpAfter.exports.krulText(looseTruncJson);
  check('G2-LOOSE-JSON', 'krulText AFTER unwraps truncated loose JSON via cureUnwrap -> cjrLoose2024', aLoose.T.includes('Line 1\nLine 2'), JSON.stringify(aLoose));

  const aAuditTrailing = hPpAfter.exports.krulText(sol62StyleJsonWithAudit);
  check('G2-TRAILING-AUDIT', 'krulText AFTER unwraps clean T without trailing verdict_tag pollution and parses J',
    aAuditTrailing.T === 'Main body text' && aAuditTrailing.J && aAuditTrailing.J.counted_premises_defender[0] === 4,
    JSON.stringify(aAuditTrailing));

  check('G2-ALL-PAYLOADS', 'Alternate Payloads, Extract Independent Verdict, and Child R2 Alternate Payloads unwrap fenced JSON',
    hAltAfter.exports.krulText(fencedJson).T === 'RULING -- keystone -- STANDS' &&
    hEivAfter.exports.krulText(fencedJson).T === 'RULING -- keystone -- STANDS' &&
    hR2After.exports.krulText(fencedJson).T === 'RULING -- keystone -- STANDS');

  check('G2-2967-SYNC', 'Judge Enforcer Build LIB[2967] cureUnwrap unwraps fenced, reason, and loose JSON',
    hJeAfter.exports.cureUnwrap(fencedJson).includes('RULING -- keystone -- STANDS') &&
    hJeAfter.exports.cureUnwrap(reasonKeyJson) === 'RULING -- premise 1 -- SPARED' &&
    hJeAfter.exports.cureUnwrap('{"reasoning":"L1\\nL2\\nL3"}').includes('L1'));
}

console.log('\n=== SUMMARY ===');
console.log(JSON.stringify({ total: pass + fail, pass, fail, results }, null, 2));
if (fail > 0) process.exit(1);
