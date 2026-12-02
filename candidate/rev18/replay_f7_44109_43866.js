#!/usr/bin/env node
'use strict';
/**
 * Standalone F7 Replay Script (Revision 18 v4 / WALL-13452 / WALL-13454):
 * Compares live Rev 17 Judge Enforcer E-B7 scanner (LIB[3175..3189]) BEFORE
 * against Rev 18 B7.scan (LIB[2491..2508]) AFTER across ALL stored judgments of:
 *   - Run 44109 (5 verdicts: 3 judgments.json + 2 drv_removed)
 *   - Run 43866 (4 verdicts: 3 judgments.json + 1 drv_removed)
 * Using the uncrossed §27 column mapping:
 *   CR1=claude_r1, CR2=claude_r2, CR3=engine_r3, CR4=defender_r4
 *   DR1=engine_r1, DR2=engine_r2, DR3=challenger_r3, DR4=challenger_r4
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const BASE_MAIN = path.join(ROOT, 'live_snapshots/wf_main_rev17_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev18_candidate.json');
const REV18_REVERT = path.join(__dirname, 'revert_rev18.json');
const DATA_44109 = path.join(__dirname, 'replay_data/run_44109_f7.json');
const DATA_43866 = path.join(__dirname, 'replay_data/run_43866_f7.json');

function getJeSource(wfPath) {
  let parts;
  if (fs.existsSync(wfPath)) {
    const wf = C.loadWorkflow(fs.readFileSync(wfPath, 'utf8')).wf;
    parts = C.splitLib(wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  } else if (wfPath === BASE_MAIN && fs.existsSync(REV18_REVERT)) {
    const rev = JSON.parse(fs.readFileSync(REV18_REVERT, 'utf8'));
    parts = C.splitLib(rev.main.nodes[0].base_jsCode);
  } else {
    throw new Error('Workflow snapshot not found: ' + wfPath);
  }
  return C.rebuild(parts.lines, parts.map['Judge Enforcer Build']);
}

function replayJeB7Scan(jeSrc, R, judge) {
  const bodies = [JSON.stringify({
    payload: {
      judge_seat: judge.seat,
      verdict_raw: judge.verdict_raw,
      verdict_tag: 'BROKEN',
      defense_standing: 'COLLAPSED',
      conceded_links: 0,
      challenge_standing: 'COLLAPSED',
      challenger_conceded_links: 0
    }
  })];
  const stub = items => ({ isExecuted: items.length > 0, first: () => ({ json: items[0] || {} }), all: () => items.map(x => ({ json: x })) });
  const nodes = {
    'Resolve Seats': [{ enforcer: { api_model: 'deepseek/deepseek-v3' } }],
    'Panel Cure Check': [{ bodies }],
    'Init Seats': [{ run_token: 'F7-REPLAY' }],
    'Panel Cure Normalize 1': [{ cure: { rounds: R } }],
    'Cited Verses': [],
    'L2 Words': [],
    'L2 Lexicon': []
  };
  const ctx = vm.createContext({
    console, Buffer, URL, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite,
    $: name => stub(nodes[name] || []),
    $input: { first: () => ({ json: {} }), all: () => [] }
  });
  const headPart = jeSrc.slice(0, jeSrc.indexOf('const AG=[];'));
  const laIdx = jeSrc.indexOf('const lastAfter=', jeSrc.indexOf('const AG=[];'));
  const listPart = jeSrc.slice(laIdx, jeSrc.indexOf('const VG=[];', laIdx));
  const refsLine = jeSrc.slice(jeSrc.indexOf('const refsOf='), jeSrc.indexOf('const HOLD='));
  const ri11Idx = jeSrc.indexOf('const __ri11=');
  const ri11Line = jeSrc.slice(ri11Idx, jeSrc.indexOf('\n', ri11Idx) + 1);
  const b7Start = jeSrc.indexOf(jeSrc.includes('{const __acG=a=>{') ? '{const __acG=a=>{' : '{const __seen=new Set();let __si=0;');
  const b7End = jeSrc.indexOf('\nif(!items.length');
  const wnAt = jeSrc.lastIndexOf('\nfunction wnOff390');
  const wnTail = wnAt > b7End ? jeSrc.slice(wnAt) : '';
  const body = headPart + '\n' + listPart + '\n' + refsLine + '\n' + ri11Line + '\nconst items=[];\n' + jeSrc.slice(b7Start, b7End) + '\n' + wnTail + '\nreturn items;\n';
  return vm.runInContext('(function(){' + body + '})()', ctx);
}

function normB7Rows(its) {
  return its.map(x => {
    const id = x.ids[0];
    return { item: id.item, rule: id.rule, flagged_line: id.flagged_line, response_line: id.response_line, b7: id.b7 };
  });
}

function assertRoundHeaders(runId, R) {
  for (const k of ['CR1', 'CR2', 'CR3', 'CR4']) {
    assert(typeof R[k] === 'string' && /^DEFENDER\b/i.test(R[k].trim()), 'Run ' + runId + ' ' + k + ' must be DEFENDER round (got: ' + String(R[k] || '').slice(0, 40) + ')');
  }
  for (const k of ['DR1', 'DR2', 'DR3', 'DR4']) {
    assert(typeof R[k] === 'string' && /^CHALLENGER\b/i.test(R[k].trim()), 'Run ' + runId + ' ' + k + ' must be CHALLENGER round (got: ' + String(R[k] || '').slice(0, 40) + ')');
  }
}

const jeBefore = getJeSource(BASE_MAIN);
const jeAfter = getJeSource(CAND_MAIN);
const runs = [
  JSON.parse(fs.readFileSync(DATA_44109, 'utf8')),
  JSON.parse(fs.readFileSync(DATA_43866, 'utf8'))
];

let total = 0;
let matched = 0;
const report = [];

for (const run of runs) {
  assertRoundHeaders(run.run_id, run.rounds);
  console.log('=== F7 REPLAY RUN ' + run.run_id + ' (' + run.verdicts.length + ' stored verdicts, §27 uncrossed rounds verified) ===');
  for (const v of run.verdicts) {
    total++;
    const before = normB7Rows(replayJeB7Scan(jeBefore, run.rounds, v));
    const after = normB7Rows(replayJeB7Scan(jeAfter, run.rounds, v));
    const exact = JSON.stringify(before) === JSON.stringify(after);
    if (exact) matched++;
    const itemsBefore = before.map(x => x.item + ' [entry=' + !!x.b7.entry + ']');
    const itemsAfter = after.map(x => x.item + ' [entry=' + !!x.b7.entry + ']');
    console.log('[' + run.run_id + ' ' + v.seat + ' (' + v.source + ')] exact=' + exact);
    console.log('  BEFORE:', JSON.stringify(itemsBefore));
    console.log('  AFTER :', JSON.stringify(itemsAfter));
    report.push({ run_id: run.run_id, seat: v.seat, source: v.source, exact, items_before: itemsBefore, items_after: itemsAfter });
  }
}

console.log('\nF7 SUMMARY:', JSON.stringify({ total, matched, failed: total - matched }));
if (total !== 9 || matched !== total) process.exit(1);
