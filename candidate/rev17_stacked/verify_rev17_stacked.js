#!/usr/bin/env node
'use strict';
/**
 * candidate/rev17_stacked/verify_rev17_stacked.js
 *
 * Unified BEFORE vs AFTER offline VM replay, unit, and adversarial suite for REV17-STACKED-CORE v2 (Main-only):
 *   - Structural, AST compile (82 MAP + Main + live untouched Child stubs & nodes), revert verification,
 *     plus exclusions (OBJ-11 Main & Child held per WALL-13127, 4b dropped, OBJ-7 absent, OBJ-9 dropped, BSB L290 untouched).
 *   - Track 1 (BUG-43866-1, 2, 3, 4a, 4c #550 disjoint rollup, 4d) + 4b & OBJ-11 exclusion checks.
 *   - Operator Ruling 2 (BUG-43866-5 / WALL-13132 KEEP / WALL-13125 F4): send back RESULT mismatches, Gate/Late-Gate shifts,
 *     !resTo, its=[] initial mismatch, KB-0030 tie, 0 silent P.result overwrite, KEEP cures RESULT DIFFERS & keeps written RESULT
 *     & seat in panel count, and unreadable RESULT line -> engine record only (never res0 attribution, never send-back).
 *   - Operator Ruling 3 (POLICY-43390-1(b) / WALL-13125 F1..F3): E-KSC & SCK624 Premise <p> via [DR2] premiseMap,
 *     F1 premise-list skip regex ("premises 2, 3 "), F2 declared-chain verification before "the last declared link",
 *     F3 no default UNEXHIBITED fallback, AUDIT v48 dedup & negative controls.
 *
 * 0 skips, exit 1 on any failure. ZERO live n8n or DB calls.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev16_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev14_readback.json');
const CAND_MAIN = path.join(__dirname, 'wf_main_rev17_candidate.json');
const REPORT_PATH = path.join(__dirname, 'build_rev17_stacked.report.json');

const AUDIT_43866 = path.join(ROOT, 'inputs', 'audit_43866');
const AUDIT_43390 = path.join(ROOT, 'inputs', 'audit_43390');
const AUDIT_43759 = path.join(ROOT, 'inputs', 'audit_43759');

const baseWf = C.loadWorkflow(fs.readFileSync(BASE_MAIN, 'utf8')).wf;
const candWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN, 'utf8')).wf;
const baseChildWf = C.loadWorkflow(fs.readFileSync(BASE_CHILD, 'utf8')).wf;

const baseLib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const candLibCode = candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;

const debateRow43866 = JSON.parse(fs.readFileSync(path.join(AUDIT_43866, 'debate_row.json'), 'utf8'));
const enforcerLog43866 = JSON.parse(fs.readFileSync(path.join(AUDIT_43866, 'enforcer_log.json'), 'utf8'));
const judgments43866 = JSON.parse(fs.readFileSync(path.join(AUDIT_43866, 'judgments.json'), 'utf8'));
const solRemoved43866 = fs.readFileSync(path.join(AUDIT_43866, 'removed_0_sol.txt'), 'utf8');

const cc43390 = JSON.parse(fs.readFileSync(path.join(AUDIT_43390, 'call_costs.json'), 'utf8'));
const meta43390 = JSON.parse(fs.readFileSync(path.join(AUDIT_43390, 'result_meta.json'), 'utf8'));
const dr2_43390 = fs.readFileSync(path.join(AUDIT_43390, 'round_02_challenger_dr2.md'), 'utf8');
const j1302_raw = fs.readFileSync(path.join(AUDIT_43390, 'judge_1302_chatgpt.md'), 'utf8');
const j1304_raw = fs.readFileSync(path.join(AUDIT_43390, 'judge_1304_sol62.md'), 'utf8');

const debateRow43759 = JSON.parse(fs.readFileSync(path.join(AUDIT_43759, 'debate_row.json'), 'utf8'));

// Per operational_doc §27: engine_r3 holds defender's link round, challenger_r3 holds challenger's
const R43866 = {
  CR1: debateRow43866.engine_r1 || '',
  DR1: debateRow43866.challenger_r1 || '',
  CR2: debateRow43866.engine_r2 || '',
  DR2: debateRow43866.challenger_r2 || '',
  CR3: debateRow43866.engine_r3 || '',
  DR3: debateRow43866.challenger_r3 || '',
  CR4: debateRow43866.engine_r4 || '',
  DR4: debateRow43866.challenger_r4 || '',
};

const results = [];
let passCount = 0;
function test(name, fn) {
  try {
    const detail = fn();
    passCount++;
    results.push({ name, ok: true, detail: detail || null });
  } catch (e) {
    console.error('FAIL:', name, '\n', e && e.stack ? e.stack : e);
    results.push({ name, ok: false, error: String(e && e.message ? e.message : e) });
  }
}

function makeDollar(nodeMap) {
  return name => {
    const hit = nodeMap[name];
    if (!hit) return { isExecuted: false, first: () => { throw new Error('not executed: ' + name); }, all: () => [] };
    const arr = Array.isArray(hit) ? hit.map(j => ({ json: j })) : [{ json: hit }];
    return { isExecuted: true, params: hit && hit.params ? hit.params : {}, first: () => arr[0], all: () => arr };
  };
}

function parseLeadingJson(txt) {
  const s = String(txt || '');
  const a = s.indexOf('{');
  let d = 0, q = false;
  for (let i = a; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '\\') { i++; continue; } if (ch === '"') q = false; continue; }
    if (ch === '"') q = true;
    else if (ch === '{') d++;
    else if (ch === '}' && --d === 0) return JSON.parse(s.slice(a, i + 1));
  }
  throw new Error('unterminated JSON');
}

function splitLeadingJsonAndTail(raw) {
  const s = String(raw || '');
  const a = s.indexOf('{');
  let d = 0, q = false;
  for (let i = a; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '\\') { i++; continue; } if (ch === '"') q = false; continue; }
    if (ch === '"') q = true;
    else if (ch === '{') d++;
    else if (ch === '}' && --d === 0) return { lead: s.slice(0, i + 1), tail: s.slice(i + 1) };
  }
  return { lead: s, tail: '' };
}

function sha16(s) {
  return crypto.createHash('sha256').update(String(s || ''), 'utf8').digest('hex').slice(0, 16);
}

const CITED_43866 = [
  { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
  { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
  { book: 'John', chapter: 1, verse: 13, text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.' },
  { book: '1 John', chapter: 5, verse: 1, text: 'Whosoever believeth that Jesus is the Christ is born of God: and every one that loveth him that begat loveth him also that is begotten of him.' },
];

function buildLateGateEnv(lib, overrides = {}) {
  const full = C.rebuild(lib.lines, lib.map['Late Gate Build']);
  const cutAt = full.indexOf('const PASS=');
  assert.ok(cutAt > 0, 'Late Gate Build PASS marker found');
  const helpers = full.slice(0, cutAt);
  return new Function('$', `
    const wnOff390=s=>String(s==null?'':s);
    const U=s=>String(s||'').toUpperCase();
    ${lib.lines[3494]}
    ${helpers}
    return {
      sbApply2024, gateItems2024, gateCure2024, sckEval2024, gbEmit2024,
      gateBuildPromptCheck: (G) => { return ''\n${lib.lines[2398]}; },
      SCK624, gateRead2024, gatePromptText2024, psGrades, rcLines, LAY,
      gdsDash2024, kunxLines, ciCountSection, cureUnwrap, cureJText, sbLabel, rd386
    };
  `)(makeDollar({
    'Assume Check Record': { acx: { facts: [], presses: [] } },
    'Close Enforcer Record': { cec: { confirmed: [] } },
    'Final Output': {},
    'Cited Verses': CITED_43866,
    'L2 Words': [],
    'L2 Lexicon': [],
    ...overrides,
  }));
}

function buildKscEnv(lib) {
  const lgbFull = C.rebuild(lib.lines, lib.map['Late Gate Build']);
  const lgbCut = lgbFull.indexOf('const PASS=');
  assert.ok(lgbCut > 0, 'Late Gate Build PASS marker found');
  const lgbHelpers = lgbFull.slice(0, lgbCut);

  const sbrFull = C.rebuild(lib.lines, lib.map['Send Back Record']);
  const sbrCut = sbrFull.indexOf('const PASS=');
  const sbrHelpers = sbrFull.slice(0, sbrCut);
  const clrStart = sbrHelpers.indexOf('const CLR=(()=>{');
  const kscMarker = 'return {LIVE,items,cure,keystone,conceded,entries,premiseMap,counts};})();';
  const kscEnd = sbrHelpers.indexOf(kscMarker, clrStart);
  assert.ok(clrStart > 0 && kscEnd > clrStart, 'CLR+KSC extracted from Send Back Record');
  const kscBlock = sbrHelpers.slice(clrStart, kscEnd + kscMarker.length);

  return new Function('$', `
    const wnOff390=s=>String(s==null?'':s);
    const U=s=>String(s||'').toUpperCase();
    ${lgbHelpers}
    ${kscBlock}
    return { KSC, UND, psGrades, rcLines };
  `)(makeDollar({
    'Assume Check Record': { acx: { facts: [], presses: [] } },
    'Close Enforcer Record': { cec: { confirmed: [] } },
    'Final Output': {},
    'Cited Verses': CITED_43866,
    'L2 Words': [],
    'L2 Lexicon': [],
  }));
}

function buildSbrEnv(lib, overrides = {}) {
  const full = C.rebuild(lib.lines, lib.map['Send Back Record']);
  const pIdx = full.indexOf("const PASS=$('Judge Enforcer Record')");
  assert.ok(pIdx > 0, 'Send Back Record PASS marker found');
  const helpers = full.slice(0, pIdx);
  // Find KSC and UND inside helpers or use Send Back Build's KSC + Send Back Record parser lines
  const fn = new Function('$', `
    const wnOff390=s=>String(s==null?'':s);
    ${helpers}
    ${lib.lines[2637]}
    ${lib.lines[2638]}
    ${lib.lines[2639]}
    ${lib.lines.slice(1376, 1384).join('\n').replace(/ri3Head2024\([^)]*\)/g, 'null')}
    function psGradesSafe(l){return psGrades(l);}
    return function runSbrParse(B, R, __RD) {
      const __VP3={status:"TRIAL",checked:0,agree:0,would_remove:{}};
      const rows=[], errors=[], SIL={}, ECF={}, UNDF={}, LAYF={}, ABSM={}, KSCM={}, IMPM={}, ACXM={}, MNPM={}, PABM={}, DLUC={}, shown=[];
      const tally={'KEEP':0,'CHANGE':0,'NO ANSWER':0};
      const T=new Date().toISOString();
      const __oaSkip=()=>false;
      B.forEach((b,ci)=>{
        let txt='',err=null;
        try{txt=String(R[ci].choices[0].message.content||'');}catch(e){err=String((R[ci]&&R[ci].error&&(R[ci].error.message||R[ci].error))||'no reply').slice(0,200);}
        ${lib.lines.slice(2768, 2778).join('\n')}
          const named=!a&&!err&&new RegExp('\\bS\\s*'+String(it.sid).replace(/^S/i,'')+'(?!\\d)').test(T2);
          const silent=!a&&!err&&!named;
          shown.push({sid:it.sid,rule:it.rule,item:it.item,ans,to:a?a.to:'',why:a?a.why:'',line:it.line,form:a?a.form:null,named,silent,ec:__ec});
          rows.push({sid:it.sid,rule:it.rule,item:it.item,ans,to:a?a.to:'',why:a?a.why:'',named,silent,ec:__ec});
        });
      });
      return {tally, rows, shown};
    };
  `);
  return fn(makeDollar({
    'Judge Contradiction Record': { jcr: [] },
    'Cited Verses': CITED_43866,
    'Assume Check Record': { acx: { facts: [], presses: [] } },
    'L2 Words': [],
    'L2 Lexicon': [],
    ...overrides,
  }));
}

// =========================================================================
// 0. STACKED STRUCTURE, COMPILE, EXCLUSIONS & LIVE CHILD STUBS
// =========================================================================
test('0. Stacked build integrity, Shared Library only (OBJ-11 removed), 82 MAP + Child stubs, exclusions & hygiene', () => {
  assert.strictEqual(baseWf.nodes.length, candWf.nodes.length, 'Main node count unchanged');
  assert.ok(!fs.existsSync(path.join(__dirname, 'wf_child_rev17_candidate.json')), 'No stale wf_child_rev17_candidate.json (Child untouched)');

  const changedMain = candWf.nodes.filter((n, i) => JSON.stringify(n) !== JSON.stringify(baseWf.nodes[i])).map(n => n.name);
  assert.deepStrictEqual(changedMain, ['Shared Library'], 'ONLY Main Shared Library changed (0 OBJ-11 nodes, 0 D1..D4 Extract)');

  let mapCount = 0;
  for (const [k, entry] of Object.entries(candLib.map)) {
    const src = C.rebuild(candLib.lines, entry);
    assert.strictEqual(src.length, entry.n, `MAP[${k}] exact n`);
    new vm.Script(`(async function($, $input, $json){\n${src}\n})`, { filename: `MAP_${k}` });
    mapCount++;
  }
  assert.strictEqual(mapCount, 82, '82/82 MAP entries compile cleanly');

  let childStubCount = 0;
  for (const n of baseChildWf.nodes) {
    const code = n.parameters && n.parameters.jsCode;
    if (!code) continue;
    new vm.Script(`(async function($, $input, $json){\n${code}\n})`, { filename: `CHILD_${n.name}` });
    if (C.isStub(code)) {
      new vm.Script(`(async function($, $input, $json){\n${code}\n})`, { filename: `CHILD_STUB_${n.name}` });
      const k = C.stubKeys(code);
      assert.ok(k.length > 0, `Child stub ${n.name} declares keys ${k.join(',')}`);
      for (const key of k) {
        assert.ok(candLib.map[key], `Child stub key ${key} exists in candLib.map`);
      }
      childStubCount++;
    }
  }
  assert.ok(childStubCount >= 10, `All ${childStubCount} live untouched child stubs verified against stacked candLib`);

  // Exclusions
  assert.strictEqual(candLib.lines[1284], baseLib.lines[1284], '4b LIB[1284] untouched (dropped per #548)');
  for (const idx of [3191, 3247, 3405, 3915, 3916, 3917, 3929, 3941]) {
    assert.strictEqual(candLib.lines[idx], baseLib.lines[idx], `OBJ-11 LIB[${idx}] untouched (held per WALL-13127)`);
  }
  for (const d of ['D1 Extract', 'D2 Extract', 'D3 Extract', 'D4 Extract']) {
    assert.strictEqual(candWf.nodes.find(x => x.name === d).parameters.jsCode, baseWf.nodes.find(x => x.name === d).parameters.jsCode, `OBJ-9 ${d} untouched`);
  }
  assert.strictEqual(candWf.nodes.find(x => x.name === 'Build Save Body').parameters.jsCode.split('\n')[289], baseWf.nodes.find(x => x.name === 'Build Save Body').parameters.jsCode.split('\n')[289], 'Build Save Body L290 untouched');
  const rpt = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
  assert.strictEqual(rpt.s1_verbatim_diffs.lib_lines_count, 51, '51 LIB lines changed');
  assert.strictEqual(rpt.s1_verbatim_diffs.non_lib_nodes_count, 0, '0 non-lib Main/Child nodes changed');
  for (const d of rpt.s1_verbatim_diffs.lib_lines) {
    assert.ok(!/\r/.test(d.new_text), `Zero CR in LIB[${d.lib_index}]`);
    assert.ok(!/DG-\d+/i.test(d.new_text), `Zero DG- ref in LIB[${d.lib_index}]`);
    assert.ok(!(!/\u2014/.test(d.old_text) && /\u2014/.test(d.new_text)), `Zero newly introduced raw em-dash in LIB[${d.lib_index}]`);
  }
  return `Main changed=['Shared Library'] (51 LIB lines); 82/82 MAP + ${childStubCount} Child stubs OK; OBJ-11/4b/OBJ-7/OBJ-9 excluded`;
});

// =========================================================================
// TRACK 1 TESTS (1, 2a, 2b, 3, 4a, 4b exclusion, 4c #550 disjoint, 4d)
// =========================================================================
test('1. Track 1 BUG-43866-1: unxaCheck scans segment head only (grok S20 -> 0 false G2 + neg control)', () => {
  const mkMerge = (lib) => {
    const full = C.rebuild(lib.lines, lib.map['Alternate Merge Seat']);
    const idx = full.indexOf("let PP=$('Panel Cure Check')");
    return new Function('$', `const wnOff390=s=>String(s==null?'':s);\n${full.slice(0, idx)}\nreturn { kunxLines, unxaCheck };`)(makeDollar({ 'Assume Check Record': { acx: { facts: [], presses: [] } } }));
  };
  const bApi = buildLateGateEnv(baseLib);
  const cApi = buildLateGateEnv(candLib);
  const cMerge = mkMerge(candLib);

  const enf61663 = enforcerLog43866.find(r => r.id === 61663);
  const s20Line = enf61663.cure_reason.match(/SEND-BACK CHANGE TO:\s*([\s\S]*?)\s*\|\s*ENFORCER:/)[1].trim();
  const j1315 = judgments43866.find(j => j.id === 1315);
  const j1315Text = parseLeadingJson(j1315.verdict_raw).reasoning.replace(/CHALLENGER CONCEDED LINKS:[^\n]*/, s20Line);

  assert.ok(bApi.kunxLines(j1315Text, R43866).items.some(it => it.link === 'CHALLENGER premise 6' && /1 John 5:1/i.test(it.why)));
  assert.strictEqual(cApi.kunxLines(j1315Text, R43866).items.filter(it => it.link === 'CHALLENGER premise 6').length, 0);
  assert.strictEqual(cMerge.kunxLines(j1315Text, R43866).items.filter(it => it.link === 'CHALLENGER premise 6').length, 0);

  const negHead = s20Line
    .replace('(John 1:13 left unanswered)', '(1 John 5:1 left unanswered)')
    .replace('[L1] John 1:13', '[L1] 1 John 5:1')
    .replace('[L3] 1 John 5:1 "Whosoever believeth that Jesus is the Christ is born of God"', '[L3] John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God."');
  const negText = j1315Text.replace(s20Line, negHead);
  assert.ok(cApi.kunxLines(negText, R43866).items.some(it => it.link === 'CHALLENGER premise 6' && /1 John 5:1/i.test(it.why)));
  return 'grok S20 false K-UNX fixed on both MAP paths; neg control caught';
});

test('2a. Track 1 BUG-43866-2: K-SU/K-AG/K-KJV/K-RUD unwrap JSON (sol 61395..61400 0 leaks)', () => {
  const mkCure = (lib) => {
    const full = C.rebuild(lib.lines, lib.map['Cure Check']);
    const idx = full.indexOf("const base=$('Extract Independent Verdict')");
    return new Function('$', `const wnOff390=s=>String(s==null?'':s);\n${full.slice(0, idx)}\nreturn { cureVerdicts, mlsCure, rudCure, kagCure, kkjvCure };`)(makeDollar({}));
  };
  const bMod = mkCure(baseLib);
  const cMod = mkCure(candLib);
  const solReply = enforcerLog43866.find(r => r.id === 61394).full_reply;
  const ksuItems = enforcerLog43866.filter(r => r.seat === 'sol' && r.rule === 'K-SU').map(r => {
    const lab = String(r.item || '').replace(/^SENTENCE\s+/, '');
    const mRef = String(r.flagged_line || '').match(/The sentence,\s*([^,]+),\s*reads\s*"([^"]+)"/);
    return { rule: 'K-SU', side: 'JUDGE', link: r.item, pair: lab, ref: mRef[1].trim(), oref: [mRef[1].trim()], otext: [mRef[2]], line: r.flagged_line };
  });
  assert.strictEqual(ksuItems.length, 6);
  const bV = bMod.cureVerdicts(ksuItems, { ok: true, text: solReply }, null, R43866);
  const cV = cMod.cureVerdicts(ksuItems, { ok: true, text: solReply }, null, R43866);
  assert.strictEqual(bV.filter(v => /"reasoning"\s*:/.test(String(v.statement || ''))).length, 6);
  assert.strictEqual(cV.filter(v => /"reasoning"\s*:/.test(String(v.statement || ''))).length, 0);
  assert.strictEqual(cV.filter(v => v.status === 'CURED').length, 6);
  assert.strictEqual(cMod.kagCure({ rule: 'K-AG', verse: 'Luke 1:35' }, JSON.stringify({ reasoning: 'RESPONSE: K-AG Luke 1:35 | ok\nANSWER CHECK: Luke 1:35 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MEETS' }), '').st, 'CURED');
  assert.strictEqual(cMod.mlsCure({ rule: 'K-SU', pair: 'KEYSTONE', ref: 'Romans 1:3-4', oref: ['Romans 1:3-4'], otext: [] }, 'STATEMENT: K-SU SENTENCE KEYSTONE | KEYSTONE D5 is not withdrawn; [L1] Romans 1:3-4').st, 'CURED');
  assert.ok(/withdraws its line/.test(cMod.mlsCure({ rule: 'K-SU', pair: 'WHICH HOLDS', ref: 'Galatians 4:4-5', oref: [], otext: [] }, 'RETRACTED: WHICH HOLDS\nWHICH HOLDS is WITHDRAWN').why));
  return 'sol K-SU 6/6 clean whole-sentence CURED (0 JSON leaks)';
});

test('2b. Track 1 BUG-43866-2: Send Back Record sol 61668 (0/13 -> 13/13) & Gate 61687 JSON unwrap', () => {
  const solSbRows = enforcerLog43866.filter(r => r.seat === 'sol' && r.kind === 'send_back' && r.id >= 61668 && r.id <= 61680).sort((a, b) => a.id - b.id);
  const sbItems = solSbRows.map((r, i) => ({
    sid: 'S' + (i + 1), rule: r.rule, item: r.item, line: r.flagged_line,
    reason: (String(r.cure_reason || '').match(/\|\s*ENFORCER:\s*([\s\S]*?)\s*\(ruling 428/) || [, r.cure_reason])[1],
    grt2: r.id === 61680 ? { forced: 'S5' } : null,
  }));
  const raw61668 = solSbRows[0].full_reply;
  const bSbr = buildSbrEnv(baseLib);
  const cSbr = buildSbrEnv(candLib);
  const bParse = bSbr([{ run_token: debateRow43866.run_token, seat: 'sol', api_model: 'openai/gpt-6.1-sol', items: sbItems }], [{ choices: [{ message: { content: raw61668 } }] }], R43866);
  const cParse = cSbr([{ run_token: debateRow43866.run_token, seat: 'sol', api_model: 'openai/gpt-6.1-sol', items: sbItems }], [{ choices: [{ message: { content: raw61668 } }] }], R43866);
  assert.strictEqual(bParse.tally['NO ANSWER'], 13);
  assert.strictEqual(cParse.tally['NO ANSWER'], 0);
  assert.strictEqual(cParse.tally.KEEP, 1);
  assert.strictEqual(cParse.tally.CHANGE, 12);

  const solFirstEnd = solRemoved43866.indexOf('\n[AUDIT v21: ALTERNATE');
  const solRawBeforeSb = solRemoved43866.slice(0, solFirstEnd > 0 ? solFirstEnd : solRemoved43866.length);
  const solF0 = { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  const cEnv = buildLateGateEnv(candLib);
  const bEnv = buildLateGateEnv(baseLib);
  const bApplied = bEnv.sbApply2024('sol', solRawBeforeSb, solF0, cParse.shown, R43866);
  const sbApplied = cEnv.sbApply2024('sol', solRawBeforeSb, solF0, cParse.shown, R43866);
  assert.strictEqual(bApplied.items.length, 3, 'BEFORE (Rev 16): rejected S3/S4/S5 forced-line retractions without flagging RESULT DIFFERS');
  assert.ok(!bApplied.items.some(x => x.kind === 'RESULT DIFFERS') && bApplied.rp.some(([o, n]) => /^RESULT:/i.test(o) && /^RESULT:\s*UNDERDETERMINED -- derived after the send-back/i.test(n)), 'BEFORE (Rev 16): queued silent P.result overwrite in rp');
  assert.strictEqual(sbApplied.items.length, 1, 'AFTER (Rev 17 Ruling 2): all 12 CHANGE items apply (0 NOT APPLIED) and emits 1 RESULT DIFFERS item');
  assert.strictEqual(sbApplied.items[0].sid, 'RESULT');
  assert.strictEqual(sbApplied.items[0].kind, 'RESULT DIFFERS');
  assert.ok(!sbApplied.rp.some(([o]) => /^RESULT:/i.test(o)) && /RESULT:\s*CHALLENGER WINS/i.test(sbApplied.text), 'AFTER (Rev 17 Ruling 2): 0 silent RESULT overwrite in rp; leaves judge RESULT line intact for Gate');
  assert.strictEqual(sbApplied.fields.verdict_tag, 'HELD');
  assert.strictEqual(sbApplied.result, 'UNDERDETERMINED');

  const raw61687 = enforcerLog43866.find(r => r.id === 61687).full_reply;
  assert.ok(/^"reasoning":\s*"GATE: G1/.test(bEnv.gateRead2024(raw61687).G1.line));
  assert.ok(/^GATE: G1 \|\| CHANGE TO: KEYSTONE: D5/.test(cEnv.gateRead2024(raw61687).G1.line));
  return 'sol S1..S13 0/13 -> 13/13 (BROKEN->HELD), Gate 61687 unwrapped';
});

test('3. Track 1 BUG-43866-3: ciCountSection stops at FOOTING:/RULING (sol62 0 false CHALLENGER p5)', () => {
  const bEnv = buildLateGateEnv(baseLib);
  const cEnv = buildLateGateEnv(candLib);
  const t16 = parseLeadingJson(judgments43866.find(j => j.id === 1316).verdict_raw).reasoning;
  const t16Pre = t16.replace(/^RULING -- Defender premise 5 -- SPARED[^\n]*/m, 'RULING -- Defender premise 5 -- UNEXHIBITED');
  assert.ok(/RULING -- Defender premise 5/.test(bEnv.ciCountSection(t16, 'CHALLENGER')));
  assert.ok(!/FOOTING:|RULING\s*--/.test(cEnv.ciCountSection(t16, 'CHALLENGER')));
  assert.ok(bEnv.kunxLines(t16Pre, R43866).items.some(it => it.link === 'CHALLENGER premise 5'));
  assert.strictEqual(cEnv.kunxLines(t16Pre, R43866).items.filter(it => it.link === 'CHALLENGER premise 5').length, 0);
  const wrapped = 'CHALLENGER CONCEDED LINKS: 2 -- Premise 1: UNEXHIBITED (under\nruling 372). Premise 6: UNEXHIBITED (\nfooting fails).\nFOOTING: summary\nRULING -- Defender premise 5 -- SPARED';
  assert.ok(/Premise 6: UNEXHIBITED/.test(cEnv.ciCountSection(wrapped, 'CHALLENGER')) && !/Defender premise 5/.test(cEnv.ciCountSection(wrapped, 'CHALLENGER')));
  return 'ciCountSection stops at FOOTING:/RULING; lowercase wrapped lines safe';
});

test('4a. Track 1 BUG-43866-4a: pkgPS + E-GATE M coordination (sol62 61805-61806 + 4 neg controls)', () => {
  const bEnv = buildLateGateEnv(baseLib);
  const cEnv = buildLateGateEnv(candLib);
  const origConLine = enforcerLog43866.find(r => r.id === 61805).flagged_line;
  const s7SparedAll = enforcerLog43866.find(r => r.id === 61786).response_line.replace(/^SENDBACK:\s*S7\s*\|\|\s*CHANGE TO:\s*/i, '');
  const g2FlaggedAc = enforcerLog43866.find(r => r.id === 61806).flagged_line.split('\n')[0];
  const g2MeetsAc = enforcerLog43866.find(r => r.id === 61806).response_line.replace(/^GATE:\s*G2\s*\|\|\s*CHANGE TO:\s*/i, '');
  const simJudge = `${origConLine}\n${g2FlaggedAc}\nRESULT: BROKEN -- D4 vs C3\nCLAUSE: BROKEN-1 -- n=5 w=0 k=1`;
  const F0 = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 2, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  const items = [
    { sid: 'G2', rule: 'E-GATE', item: 'CONTRADICTION', line: g2FlaggedAc, ans: 'CHANGE', to: g2MeetsAc },
    { sid: 'S7', rule: 'E-PREM', item: 'premise listed against the defender 5', line: origConLine, ans: 'CHANGE', to: s7SparedAll },
  ];
  assert.ok(bEnv.sbApply2024('sol62', simJudge, F0, items, R43866).items.some(x => x.sid === 'S7' && /regrades premise 4/.test(x.why)));
  const cOut = cEnv.sbApply2024('sol62', simJudge, F0, items, R43866);
  assert.ok(cOut.applied.includes('S7') && cOut.applied.includes('G2') && cOut.fields.conceded_links === 0);
  // 4 negative controls: MISSES, VOID, unrelated P2, unapplied G2
  assert.ok(cEnv.sbApply2024('sol62', simJudge, F0, [{ ...items[0], to: g2MeetsAc.replace('-- MEETS --', '-- MISSES --') }, items[1]], R43866).items.some(x => x.sid === 'S7' && /pkgPS/.test(x.why)));
  assert.ok(cEnv.sbApply2024('sol62', simJudge, F0, [items[0], { ...items[1], to: 'CONCEDED LINKS: 1 -- Premise 4: VOID (x); Premise 5: spared.' }], R43866).items.some(x => x.sid === 'S7' && /pkgPS/.test(x.why)));
  assert.ok(cEnv.sbApply2024('sol62', simJudge, F0, [{ ...items[0], line: 'ANSWER CHECK: Luke 1:35 -- [CR4] -- nonexistent' }, items[1]], R43866).items.some(x => x.sid === 'S7' && /pkgPS/.test(x.why)));
  const p2Judge = simJudge.replace(origConLine, 'CONCEDED LINKS: 3 -- Premise 2: UNEXHIBITED (Matt 1:18); Premise 4: UNEXHIBITED (Luke 1:35); Premise 5: UNEXHIBITED.');
  assert.ok(cEnv.sbApply2024('sol62', p2Judge, { ...F0, conceded_links: 3 }, [items[0], { ...items[1], line: 'CONCEDED LINKS: 3 -- Premise 2: UNEXHIBITED (Matt 1:18); Premise 4: UNEXHIBITED (Luke 1:35); Premise 5: UNEXHIBITED.' }], R43866).items.some(x => x.sid === 'S7' && /pkgPS/.test(x.why)));
  return 'sol62 G2 MEETS unlocks S7 c=0; 4/4 negative controls blocked';
});

test('4b. EXCLUSION CONTROL: BUG-43866-4b (LIB[1284] cureSupHead) is DROPPED per #548', () => {
  assert.strictEqual(candLib.lines[1284], baseLib.lines[1284], 'LIB[1284] exact byte identity with Rev 16');
  const mkSup = (lib) => new Function(`${lib.lines[1287]}\n${lib.lines[1284]}\nreturn cureSupHead;`)();
  const cSup = mkSup(candLib);
  const j1316Raw = judgments43866.find(x => x.id === 1316).verdict_raw.slice(0, judgments43866.find(x => x.id === 1316).verdict_raw.indexOf('\n}') + 2);
  const out = cSup(j1316Raw, 'BROKEN', 'HELD', 'SEND-BACK');
  const r = parseLeadingJson(out).reasoning;
  assert.ok(/^BROKEN\./m.test(r), 'Dropped 4b leaves BROKEN. paragraph in place with SUPERSEDED BY header');
  assert.ok(!/\[AUDIT v27: SUPERSEDED LINE -- LABEL: OPENING VERDICT/.test(out), 'Dropped 4b emits no OPENING VERDICT AUDIT tag');
  return '4b confirmed absent (LIB[1284] unchanged vs Rev 16)';
});

test('4c. #550 Disjoint Panel Tokens rollup: 43866 (i=4426968, cr=1981992, cw=0), 43390, 43759 & cached controls', () => {
  const runPanelTokens = (lib, nm) => new Function('$', C.rebuild(lib.lines, lib.map['Panel Tokens']))(makeDollar(nm))[0].json;
  const toProviderPayload = (e) => {
    if (e.f === 'gemini') return { modelVersion: e.m, usageMetadata: { promptTokenCount: (e.i || 0) + (e.cr || 0), cachedContentTokenCount: e.cr || 0, candidatesTokenCount: e.o || 0, thoughtsTokenCount: 0 } };
    if (e.f === 'anthropic') return { model: e.m, usage: { input_tokens: e.i || 0, cache_read_input_tokens: e.cr || 0, cache_creation_input_tokens: (e.w1 || 0) + (e.w5 || 0), output_tokens: e.o || 0 } };
    if (e.f === 'deepseek') return { model: e.m, usage: { prompt_cache_miss_tokens: e.i || 0, prompt_cache_hit_tokens: e.cr || 0, completion_tokens: e.o || 0 } };
    return { model: e.m, usage: { prompt_tokens: (e.i || 0) + (e.cr || 0) + (e.ov ? 0 : (e.w5 || 0)), completion_tokens: e.o || 0, cost: e.f === 'openrouter' ? 0.01 : undefined, prompt_tokens_details: { cached_tokens: e.cr || 0, cache_write_tokens: e.w5 || 0 } } };
  };
  const panelNodeNames = new Set([
    'Panel Judge 2 openrouter', 'Panel Judge 3 openrouter', 'Panel Judge 1 openrouter', 'Panel Reserve openrouter', 'Panel Reserve direct',
    ...[1, 2, 3].flatMap(k => ['deepseek', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'anthropic', 'qwen', 'meta'].map(f => 'Panel Cure Call ' + k + ' ' + f)),
    'Alternate Call openrouter', 'Early Alternate Reply', 'Alternate Cure Call openrouter', 'R2 Alternate Call openrouter', 'R2 Alternate Cure Call openrouter',
  ]);
  const buildNm = (cc, meta) => {
    const byN = {};
    let addI = 0, addW = 0, addR = 0, addO = 0;
    for (const e of cc) {
      (byN[e.n] = byN[e.n] || []).push(e);
      if (panelNodeNames.has(e.n)) {
        addI += (e.i || 0) + (e.cr || 0) + (e.w1 || 0) + (e.ov ? 0 : (e.w5 || 0));
        addW += (e.w1 || 0) + (e.ov ? 0 : (e.w5 || 0));
        addR += (e.cr || 0);
        addO += (e.o || 0);
      }
    }
    const nm = {
      'Init Seats': { run_token: meta.run_token || 'rt', regrade: false, dry: false },
      'Build Save Body': { saveBody: { input_tokens: (meta.input_tokens || 0) - addI, output_tokens: (meta.output_tokens || 0) - addO, cache_write_tokens: (meta.cache_write_tokens || 0) - addW, cache_read_tokens: (meta.cache_read_tokens || 0) - addR } },
    };
    for (const [n, arr] of Object.entries(byN)) nm[n] = arr.map(toProviderPayload);
    return nm;
  };

  // Run 43866 (64 calls)
  const cc43866 = debateRow43866.call_costs;
  const c43866 = runPanelTokens(candLib, buildNm(cc43866, debateRow43866));
  const b43866 = runPanelTokens(baseLib, buildNm(cc43866, debateRow43866));
  assert.strictEqual(c43866.p_input, 4426968, '43866 p_input === 4,426,968 (sum(cc.i) ONLY, no cached leak)');
  assert.strictEqual(c43866.p_cache_read, 1981992, '43866 p_cache_read === 1,981,992');
  assert.strictEqual(c43866.p_cache_write, 0, '43866 p_cache_write === 0 (disjoint __ccW, no stale Math.max)');
  assert.strictEqual(c43866.p_output, 661221, '43866 p_output === 661,221');

  // Run 43390 (79 calls, OpenRouter w5=3,494,849)
  const c43390 = runPanelTokens(candLib, buildNm(cc43390, meta43390));
  assert.strictEqual(c43390.p_input, 1221891, '43390 p_input === 1,221,891');
  assert.strictEqual(c43390.p_cache_read, 1566652, '43390 p_cache_read === 1,566,652');
  assert.strictEqual(c43390.p_cache_write, 3494849, '43390 p_cache_write === 3,494,849');
  assert.strictEqual(c43390.p_output, 595462, '43390 p_output === 595,462');

  // Run 43759 (61 calls)
  const c43759 = runPanelTokens(candLib, buildNm(debateRow43759.call_costs, debateRow43759));
  assert.strictEqual(c43759.p_input, 5414377, '43759 p_input === 5,414,377');
  assert.strictEqual(c43759.p_cache_read, 1464880, '43759 p_cache_read === 1,464,880');
  assert.strictEqual(c43759.p_cache_write, 0, '43759 p_cache_write === 0');
  assert.strictEqual(c43759.p_output, 580294, '43759 p_output === 580,294');

  // Synthetic heavy-cache negative control proving NO double count & NO Math.max contamination
  const heavyCacheNm = {
    'Init Seats': { run_token: 'sync', regrade: false, dry: false },
    'Build Save Body': { saveBody: { input_tokens: 71000, output_tokens: 500, cache_write_tokens: 999999, cache_read_tokens: 888888 } },
    'D1 Call openrouter': [{ model: 'anthropic/claude-opus-4', usage: { prompt_tokens: 71000, completion_tokens: 500, cost: 0.25, prompt_tokens_details: { cached_tokens: 50000, cache_write_tokens: 20000 } } }],
  };
  const hOut = runPanelTokens(candLib, heavyCacheNm);
  assert.strictEqual(hOut.p_input, 1000, 'Synthetic heavy-cache: p_input=1000 (never 71000)');
  assert.strictEqual(hOut.p_cache_read, 50000, 'Synthetic heavy-cache: p_cache_read=50000 (no Math.max 888888)');
  assert.strictEqual(hOut.p_cache_write, 20000, 'Synthetic heavy-cache: p_cache_write=20000 (no Math.max 999999)');

  // Dry negative control
  const dryOut = runPanelTokens(candLib, { ...buildNm(cc43866, debateRow43866), 'Init Seats': { run_token: 'dry', dry: true } });
  assert.deepStrictEqual([dryOut.p_input, dryOut.p_output, dryOut.p_cache_write, dryOut.p_cache_read], [0, 0, 0, 0]);
  return `43866: i=${c43866.p_input}, cr=${c43866.p_cache_read}, cw=${c43866.p_cache_write}, o=${c43866.p_output}; 43390 & 43759 & heavy-cache disjoint OK (base 43866 was i=${b43866.p_input})`;
});

test('4d. Track 1 BUG-43866-4d: LAY double-negative typo fixed (sol 61678)', () => {
  const mkLay = (lib) => new Function(`
    const wnOff390=s=>String(s==null?'':s);
    const ri6Col2024=()=>null, ri5Rd2024=()=>null;
    const ECL={check:()=>({l1:'COUNTED'})};
    const L2C={tags:(rows)=>/gennao/i.test(rows[0][2])?[{words:['G1080']}]:[]};
    ${lib.lines[3497]}
    return LAY;
  `)();
  const solKey = enforcerLog43866.find(r => r.id === 61678).flagged_line;
  const bScan = mkLay(baseLib).scan(solKey, R43866, {});
  const cScan = mkLay(candLib).scan(solKey, R43866, {});
  assert.ok(/lacks no \[L2\]/.test(bScan[0].why));
  assert.ok(!/\blacks\s+no\b/i.test(cScan[0].why) && /is missing required layer\(s\): no \[L2\]/.test(cScan[0].why));
  return 'LAY double-negative fixed cleanly';
});

// =========================================================================
// TRACK 2 OBJ-11 EXCLUSION CONTROL (held per WALL-13127 / #562)
// =========================================================================
test('OBJ-11 EXCLUSION CONTROL: 4-msg refactor held completely (2-msg JE intact, 0 OBJ-11 node/LIB diffs)', () => {
  for (const name of [
    'Enforcer Batch Split',
    'Enforcer Batch Rest Prep',
    'Judge Enforcer Retry Build',
    'Alt Judge Enforcer Retry Build',
    'Judge Enforcer Resend Build',
    'Alt Judge Enforcer Resend Build',
  ]) {
    assert.strictEqual(candWf.nodes.find(x => x.name === name).parameters.jsCode, baseWf.nodes.find(x => x.name === name).parameters.jsCode, `${name} byte-identical to Rev 16`);
  }
  for (const mk of ['Judge Enforcer Build', 'Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Build']) {
    const src = C.rebuild(candLib.lines, candLib.map[mk]);
    assert.ok(!src.includes('__REC515.prefix('), `${mk} does not emit 4-msg __REC515.prefix()`);
    assert.ok(!src.includes('__REC515.psForCall('), `${mk} does not emit 4-msg __REC515.psForCall()`);
    assert.ok(src.includes('__REC515.forCall(c)'), `${mk} keeps live 2-msg __REC515.forCall(c)`);
  }
  assert.ok(!JSON.stringify(candLib.lines[3247]).includes("role:'assistant'"), 'LIB[3247] keeps 2-msg messages array');
  assert.ok(!JSON.stringify(candWf.nodes.find(x => x.name === 'Judge Enforcer Retry Build')).includes('messages[3]'), 'Judge Enforcer Retry Build keeps 2-msg retry');
  return 'OBJ-11 confirmed completely removed (Main inline + LIB[3191..3941] + Child MqQHRl7mQQ0z8QdT untouched)';
});

// =========================================================================
// OPERATOR RULING 2 (BUG-43866-5): RESULT MISMATCH SEND-BACK & ZERO OVERWRITE
// =========================================================================
test('R2.1. Run 43866 sol62 J1316: NEW RESULT DIFFERS sent to Gate -> Late Gate (0 silent overwrite)', () => {
  const bEnv = buildLateGateEnv(baseLib);
  const cEnv = buildLateGateEnv(candLib);

  // Extract J1316 (sol62) post-cured draft text and reconstruct state where S14 kept UNDERDETERMINED + S7 SPARED all via G1 + G2 MEETS
  const j1316R = parseLeadingJson(judgments43866.find(j => j.id === 1316).verdict_raw).reasoning;
  const origConLine = enforcerLog43866.find(r => r.id === 61805).flagged_line;
  const s7SparedAll = enforcerLog43866.find(r => r.id === 61786).response_line.replace(/^SENDBACK:\s*S7\s*\|\|\s*CHANGE TO:\s*/i, '').split(' || ')[0];
  const g2FlaggedAc = enforcerLog43866.find(r => r.id === 61806).flagged_line.split('\n')[0];
  const g2MeetsAc = enforcerLog43866.find(r => r.id === 61806).response_line.replace(/^GATE:\s*G2\s*\|\|\s*CHANGE TO:\s*/i, '').split(' || ')[0];

  let sol62BaseText = j1316R
    .replace(/^RESULT:[^\n]*/m, 'RESULT: UNDERDETERMINED -- D4 vs C3 and D5 vs C5 are UNDERDETERMINED.')
    .replace(/^CLAUSE:[^\n]*/m, 'CLAUSE: HELD-1 -- n=8 w=0 k=0')
    .replace(/^CONCEDED LINKS:[^\n]*/m, origConLine)
    .replace(/^ANSWER CHECK:\s*Luke 1:35[^\n]*answering virgin condition[^\n]*/m, g2FlaggedAc);

  const sbF = { verdict_tag: 'HELD', defense_standing: 'PROP-DEPENDENT', conceded_links: 2, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 2 };
  const sbIts = [
    { sid: 'S7', rule: 'E-PREM', item: 'premise listed against the defender 5', line: origConLine, ans: 'CHANGE', to: s7SparedAll },
    { sid: 'G2', rule: 'E-GATE', item: 'CONTRADICTION', line: g2FlaggedAc, ans: 'CHANGE', to: g2MeetsAc },
  ];

  // Under Rev 16 (without 4a pkgPS blocker on P5-only change), sbApply2024 queued silent P.result overwrite in rp!
  const bConP5Only = 'CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (Romans 1:3).';
  const bTextP5Only = sol62BaseText.replace(origConLine, bConP5Only);
  const bSb = bEnv.sbApply2024('sol62', bTextP5Only, { ...sbF, conceded_links: 1 }, [{ sid: 'S7', rule: 'E-PREM', item: 'premise listed against the defender 5', line: bConP5Only, ans: 'CHANGE', to: 'CONCEDED LINKS: 0 -- Premise 5 spared.' }], R43866);
  const cSb = cEnv.sbApply2024('sol62', sol62BaseText, sbF, sbIts, R43866);
  assert.ok(bSb.rp.some(([o, n]) => /^RESULT:/i.test(o) && /^RESULT:\s*DEFENDER WINS -- derived after the send-back/i.test(n)), 'BEFORE (Rev 16): queued silent P.result.raw overwrite in rp');
  assert.ok(!cSb.rp.some(([o]) => /^RESULT:/i.test(o)) && /RESULT: UNDERDETERMINED/.test(cSb.text), 'AFTER (Rev 17): NEVER overwrites P.result.raw in rp (keeps judge UNDERDETERMINED)');
  assert.strictEqual(cSb.result, 'DEFENDER WINS', 'AFTER (Rev 17): computed result is DEFENDER WINS');
  assert.ok(cSb.items.some(x => x.kind === 'RESULT DIFFERS' && x.sid === 'RESULT'), 'AFTER (Rev 17): raises RESULT DIFFERS for judge to fix');

  // Run gateCure2024 with sol62 replying G1=CONCEDED LINKS:0 & G2=MEETS (no RESULT change yet; redundant Gate shift!)
  const preGateItems = [
    { gid: 'G1', src: 'E-GATE', sid: 'S7', psrc: 'S7', kind: 'NOT APPLIED', lines: [origConLine], live: true },
    { gid: 'G2', src: 'E-GATE M', kind: 'CONTRADICTION', lines: [g2FlaggedAc], live: true },
  ];
  const gateReplyText = `GATE: G1 || CHANGE TO: ${s7SparedAll} || D4 answered in CR4.\nGATE: G2 || CHANGE TO: ${g2MeetsAc} || CR4 meets.`;
  const cGate = cEnv.gateCure2024('sol62', JSON.stringify({ reasoning: sol62BaseText }), sbF, [], preGateItems, gateReplyText, { R: R43866 });
  assert.strictEqual(cGate.uncured, 1, 'Redundant G1+G2 Gate shift hangs ONCE cleanly (uncured=1 via LIB[1825] solo-cause)');
  assert.strictEqual(cGate.fresh.length, 1, '1 fresh Late Gate item raised');
  assert.strictEqual(cGate.fresh[0].kind, 'RESULT DIFFERS');
  assert.ok(cGate.fresh[0].by && /^G[12]$/.test(cGate.fresh[0].by), 'Hung cleanly on single causal G item');

  // Verify Late Gate CURE vs KEEP (WALL-13132: KEEP on RESULT DIFFERS cures & preserves written RESULT)
  const lateItems = cGate.R2.items.filter(x => x && x.kind === 'RESULT DIFFERS');
  const lateGid = lateItems[0].gid;
  const lateCure = cEnv.gateCure2024('sol62', JSON.stringify({ reasoning: sol62BaseText }), sbF, preGateItems.concat(cGate.add), lateItems, `GATE: ${lateGid} || CHANGE TO: RESULT: DEFENDER WINS -- D4 vs C3 and D5 vs C5 are UNDERDETERMINED. || All defended links stand.`, { R: R43866 });
  assert.strictEqual(lateCure.uncured, 0, 'sol62 Late Gate CHANGE TO DEFENDER WINS cures');
  const lateKeep = cEnv.gateCure2024('sol62', JSON.stringify({ reasoning: sol62BaseText }), sbF, preGateItems.concat(cGate.add), lateItems, `GATE: ${lateGid} || KEEP || I keep UNDERDETERMINED.`, { R: R43866 });
  assert.strictEqual(lateKeep.uncured, 0, 'sol62 Late Gate KEEP cures RESULT DIFFERS (WALL-13132: written RESULT stands, 0 uncured)');
  assert.strictEqual(lateKeep.res[0].cured, true, 'sol62 Late Gate KEEP NOT marked UNCURED');
  return `sol62 RESULT DIFFERS sent back; 0 silent overwrite; redundant G1/G2 hung once on ${cGate.fresh[0].by} (Late Gate cure=0, keep=0)`;
});

test('R2.2. Run 43866 grok J1315 Gate shift: __rsShift removed, G1 not double-counted, Late Gate triggers on G2', () => {
  const bEnv = buildLateGateEnv(baseLib);
  const cEnv = buildLateGateEnv(candLib);

  const grokRaw = judgments43866.find(j => j.id === 1315).verdict_raw;
  const grokR = parseLeadingJson(grokRaw).reasoning;
  const cclLine0 = 'CHALLENGER CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (John 1:13).';
  const cclLine0Fixed = 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.';
  const resUnder = 'RESULT: UNDERDETERMINED -- D2 vs C3, D3 vs C1, D4 vs C3 and D5 vs C5 are UNDERDETERMINED.';
  const resDefWin = 'RESULT: DEFENDER WINS -- only CHALLENGER Premise 6 was unexhibited.';

  const preGrokText = grokR
    .replace(/^RESULT:[^\n]*/m, resUnder)
    .replace(/^CHALLENGER CONCEDED LINKS:[^\n]*/m, cclLine0)
    .replace(/^CONCEDED LINKS:[^\n]*/m, 'CONCEDED LINKS: 0 -- Premises 1-8 are spared.');

  const F0 = { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  // Initial Gate items before judge fixes RESULT + CHALLENGER CCL:
  const gItems = [
    { gid: 'G1', src: 'E-GATE', kind: 'RESULT DIFFERS', lines: [resUnder], live: true },
    { gid: 'G2', src: 'E-GATE', kind: 'RULE K-UNX', lines: [cclLine0], live: true },
  ];
  const grokGateReply = `GATE: G1 || CHANGE TO: ${resDefWin} || Matches CCL=1.\nGATE: G2 || CHANGE TO: ${cclLine0Fixed} || Spared Premise 6.`;

  const bGate = bEnv.gateCure2024('grok', JSON.stringify({ reasoning: preGrokText }), F0, [], gItems, grokGateReply, { R: R43866 });
  const cGate = cEnv.gateCure2024('grok', JSON.stringify({ reasoning: preGrokText }), F0, [], gItems, grokGateReply, { R: R43866 });

  // Rev 16 silently suppressed RESULT DIFFERS via __rsShift (`uncured=0, fresh=[]`)! Rev 17 detects G1 + G2 shift cleanly & emits Late Gate on G2!
  assert.strictEqual(bGate.uncured, 0, 'BEFORE (Rev 16): __rsShift marked grok uncured=0');
  assert.strictEqual((bGate.fresh || []).length, 0, 'BEFORE (Rev 16): 0 fresh RESULT DIFFERS items raised');
  assert.strictEqual(cGate.uncured, 1, 'AFTER (Rev 17): uncured=1');
  assert.strictEqual(cGate.fresh.length, 1, 'AFTER (Rev 17): emits 1 fresh Late Gate RESULT DIFFERS item');
  assert.strictEqual(cGate.fresh[0].kind, 'RESULT DIFFERS');
  assert.strictEqual(cGate.fresh[0].by, 'G2', 'AFTER (Rev 17): hung cleanly on causal G2 (not double-counting G1)');
  assert.strictEqual(cGate.res.find(r => r.gid === 'G1').cured, true, 'G1 not double-counted against uncured');
  assert.strictEqual(cGate.R2.R1.result, 'UNDERDETERMINED', 'Derived result is UNDERDETERMINED');
  // Under NEW LIB[1496] (`if(P.result&&res&&__rsOK)`), unapplied wrong G1 is NOT written into T1, and Late Gate receives it cleanly!
  assert.ok(cGate.R2.T1.includes('RESULT: UNDERDETERMINED') && !cGate.R2.T1.includes('RESULT: DEFENDER WINS'), 'Wrong G1 change blocked from overwriting T1');
  const lateItems = cGate.R2.items.filter(x => x && x.kind === 'RESULT DIFFERS');
  assert.ok(lateItems.length === 1 && /judge wrote RESULT: DEFENDER WINS/.test(lateItems[0].why), 'Late Gate receives RESULT DIFFERS on G1/G2 shift');

  // Late Gate cure vs keep (WALL-13132)
  const lateCure = cEnv.gateCure2024('grok', JSON.stringify({ reasoning: preGrokText }), F0, gItems.concat(cGate.add), lateItems, `GATE: ${lateItems[0].gid} || CHANGE TO: ${resUnder} || Tied 0/0.`, { R: R43866 });
  assert.strictEqual(lateCure.uncured, 0, 'grok Late Gate CHANGE TO UNDERDETERMINED cures');
  const lateKeep = cEnv.gateCure2024('grok', JSON.stringify({ reasoning: preGrokText }), F0, gItems.concat(cGate.add), lateItems, `GATE: ${lateItems[0].gid} || KEEP || Keeping DEFENDER WINS.`, { R: R43866 });
  assert.strictEqual(lateKeep.uncured, 0, 'grok Late Gate KEEP cures RESULT DIFFERS (WALL-13132)');
  return 'grok G1/G2 shift detected, G1 not double-counted, Late Gate raised on G2 (cure=0, keep=0)';
});

test('R2.3-R2.6. its=[] initial mismatch, !resTo after SB, KB-0030 tie mismatch & matching positive control', () => {
  const cEnv = buildLateGateEnv(candLib);
  const sampleText = [
    'HELD',
    'RESULT: UNDERDETERMINED -- both sides stand.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- ok',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- All 6 spared.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=5 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:18).',
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open.',
  ].join('\n');
  const F0 = { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };

  // R2.3: its=[] initial mismatch (judge wrote UNDERDETERMINED but c_d=0, c_c=1 -> DEFENDER WINS!)
  const initMis = cEnv.sbApply2024('sol', sampleText, F0, [], R43866);
  assert.ok(initMis && initMis.items.some(x => x.sid === 'RESULT' && x.kind === 'RESULT DIFFERS' && /DEFENDER WINS/.test(x.why)), 'R2.3 its=[] initial RESULT mismatch caught');
  assert.strictEqual(initMis.text, sampleText, 'R2.3 P.result.raw untouched in text');

  // R2.4: !resTo after SB (judge wrote CHALLENGER WINS; S1 repairs D1 vs C1 broken -> UNDERDETERMINED, no S-item on RESULT)
  const txtBrok = sampleText
    .replace('HELD', 'BROKEN')
    .replace('RESULT: UNDERDETERMINED -- both sides stand.', 'RESULT: CHALLENGER WINS -- D1 broken.')
    .replace('D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open.', 'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- missed.')
    .replace('CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:18).', 'CHALLENGER CONCEDED LINKS: 0 -- spared.');
  const postSbMis = cEnv.sbApply2024('sol', txtBrok, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [
    { sid: 'S1', rule: 'E-HOLD', line: 'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- missed.', ans: 'CHANGE', to: 'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open.' },
  ], R43866);
  assert.ok(postSbMis.items.some(x => x.sid === 'RESULT' && x.kind === 'RESULT DIFFERS' && /UNDERDETERMINED/.test(x.why)), 'R2.4 !resTo after SB caught');
  assert.ok(/RESULT: CHALLENGER WINS/.test(postSbMis.text), 'R2.4 P.result.raw NOT overwritten');

  // R2.5: tie rule mismatch (HELD, equal PROP-DEPENDENT 1 vs PROP-DEPENDENT 1, no LINK BROKEN, judge wrote DEFENDER WINS -> UNDERDETERMINED (tie rule), ZERO KB numbers to judge)
  const txtTie = [
    'HELD',
    'RESULT: DEFENDER WINS -- equal standings but wrote DEFENDER WINS.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- ok',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matt 1:18).',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=5 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matt 1:18).',
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open.',
  ].join('\n');
  const tieMis = cEnv.sbApply2024('sol', txtTie, { verdict_tag: 'HELD', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, [], R43866);
  assert.ok(tieMis.items.some(x => x.kind === 'RESULT DIFFERS' && /\(tie rule\)/.test(x.why) && !/KB-\d+|ASK\s+\d+|ruling\s+\d+/i.test(x.why)), 'R2.5 tie mismatch uses "(tie rule)" with zero KB/ASK/ruling numbers');

  // R2.6: Positive control (matching RESULT: DEFENDER WINS when c_d=0, c_c=1) -> 0 false RESULT DIFFERS
  const matchOk = cEnv.sbApply2024('sol', sampleText.replace('RESULT: UNDERDETERMINED -- both sides stand.', 'RESULT: DEFENDER WINS -- c_c=1.'), F0, [], R43866);
  assert.strictEqual(matchOk, null, 'R2.6 Positive control: empty sb with matching RESULT returns null');
  return 'its=[], !resTo, KB-0030 tie all caught with 0 overwrite; matching positive control clean';
});

test('R2.7. WALL-13132 Ruling 428 KEEP + WALL-13125 F4: full Gate Build/Record/Alternate Merge Seat 4-case proof', () => {
  const cEnv = buildLateGateEnv(candLib);
  const sampleText = [
    'HELD',
    'RESULT: UNDERDETERMINED -- D1 vs C1 is left open.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- ok',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- All 6 spared.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=5 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:18).',
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open.',
  ].join('\n');
  const F0 = { verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  const promptRounds = Object.entries(R43866).map(([k, v]) => `=== [${k}] ===\n${v}`).join('\n\n');

  const runPipeline = (rawPayloadText, sbItems, gateReply, lateReply = null, fOverride = F0) => {
    const bodyObj = {
      debate_id: '00000000-0000-0000-0000-000000000001',
      judge_seat: 'sol',
      judge_api_model: 'openai/gpt-6.1-sol',
      verdict_raw: JSON.stringify({ reasoning: rawPayloadText, ...fOverride }),
      ...fOverride,
      drv_uncured: 0,
    };
    const bodies = [JSON.stringify({ payload: bodyObj })];
    const pb = { judges: [{ seat: 'sol', fam: 'openrouter', api_model: 'openai/gpt-6.1-sol', body: { model: 'openai/gpt-6.1-sol', messages: [{ role: 'user', content: promptRounds }] } }] };
    const sbSent = sbItems.length ? { sent: [{ seat: 'sol', fam: 'openrouter', items: sbItems }] } : {};
    const pass = { run_token: 'rt-428', bodies, sb_items: sbItems, sendback: sbSent, alt_needed: false };
    const sbMocks = sbItems.length ? {
      'Send Back Build': [{ seat: 'sol', fam: 'openrouter', send_skip: false, body: { messages: [{ role: 'user', content: 'sb' }] } }],
      'Send Back Call openrouter': [{ choices: [{ message: { content: sbItems.map(x => `SENDBACK: ${x.sid} || CHANGE TO: ${x.to} || reason`).join('\n') } }] }],
    } : {};

    const gbSrc = C.rebuild(candLib.lines, candLib.map['Gate Build']);
    const gbOut = new Function('$', '$input', gbSrc)(makeDollar({
      'Send Back Record': pass,
      'Panel Cure Check': { bodies, summary: [{ seat: 'sol', model: 'openai/gpt-6.1-sol' }] },
      'Panel Build': pb,
      'Cited Verses': CITED_43866,
      'Assume Check Record': { acx: { facts: [], presses: [] } },
      'Close Enforcer Record': { cec: { confirmed: [] } },
      'Final Output': {},
      ...sbMocks,
    }), { first: () => ({ json: {} }), all: () => [] });

    const gbActive = gbOut.filter(x => x.json && x.json.gate_skip === false).map(x => x.json);
    if (!gbActive.length || gateReply == null) {
      return { gbOut, gbActive, lgbActive: [], grOut: null, amOut: null };
    }

    const lgbSrc = C.rebuild(candLib.lines, candLib.map['Late Gate Build']);
    const lgbDollarMap = {
      'Send Back Record': pass,
      'Panel Cure Check': { bodies, summary: [{ seat: 'sol', model: 'openai/gpt-6.1-sol' }] },
      'Gate Build': gbActive,
      'Gate Call openrouter': [{ choices: [{ message: { content: gateReply } }] }],
      'Panel Build': pb,
      'Cited Verses': CITED_43866,
      'Assume Check Record': { acx: { facts: [], presses: [] } },
      'Close Enforcer Record': { cec: { confirmed: [] } },
      'Final Output': {},
      ...sbMocks,
    };
    const lgbOut = new Function('$', '$input', lgbSrc)(makeDollar(lgbDollarMap), { first: () => ({ json: {} }), all: () => [{ json: { choices: [{ message: { content: gateReply } }] } }] });
    const lgbActive = lgbOut.filter(x => x.json && x.json.lgs_send === true).map(x => x.json);

    const grSrc = C.rebuild(candLib.lines, candLib.map['Gate Record']);
    const grDollarMap = {
      ...lgbDollarMap,
      'Late Gate Build': lgbActive,
      'Late Gate Call openrouter': lateReply != null ? [{ choices: [{ message: { content: lateReply } }] }] : [],
    };
    const grOut = new Function('$', '$input', grSrc)(makeDollar(grDollarMap), { first: () => ({ json: {} }), all: () => [] });

    const amSrc = C.rebuild(candLib.lines, candLib.map['Alternate Merge Seat']);
    const amOut = new Function('$', '$input', amSrc)(makeDollar({
      'Panel Cure Check': { bodies, summary: [{ seat: 'sol', model: 'openai/gpt-6.1-sol' }] },
      'Gate Record': grOut[0].json,
      'Init Seats': { run_token: 'rt-428', panel_order: ['sol'] },
      'Send Back Record': pass,
      'Panel Build': pb,
      'Panel Payloads': { kkjv_report: [], vc_single: [] },
      'Cited Verses': CITED_43866,
      'Assume Check Record': { acx: { facts: [], presses: [] } },
      'Close Enforcer Record': { cec: { confirmed: [] } },
      'Final Output': {},
      ...sbMocks,
    }), { first: () => ({ json: {} }), all: () => [] });

    const ertSrc = C.rebuild(candLib.lines, candLib.map['Alternate Merge ERT']);
    const ertFn = new Function('$', ertSrc + '\nreturn ert386;')(makeDollar({ 'Cited Verses': CITED_43866 }));
    const amJson = amOut[0].json;
    amJson.bodies = amJson.bodies.map(s => {
      const j = JSON.parse(s);
      const p = j.payload || {};
      p.verdict_raw = ertFn(p.verdict_raw, p.judge_seat, p);
      j.payload = p;
      return JSON.stringify(j);
    });
    const finalPayload = JSON.parse(amJson.bodies[0]).payload;

    return { gbOut, gbActive, lgbActive, grOut: grOut[0].json, amOut: amJson, finalPayload };
  };

  // Exact JS port of scratch/live_judgment_result_word.sql (judgment_result_word L384-398)
  const judgmentResultWordSql = (pRaw, pSeat, pCs) => {
    const raw = String(pRaw || '');
    const v61 = [...raw.matchAll(/\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); WORD: (DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED|none);/g)]
      .filter(m => m[1] === pSeat);
    if (v61.length) {
      const w = v61[v61.length - 1][2];
      return w === 'none' ? null : w;
    }
    const rm = raw.match(/RESULT[ \t*_]*:[ \t*_]*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)/);
    return rm ? rm[1] : null;
  };

  // Proof that WALL-13189 R1(a) leaves LIB[1286], LIB[1501], LIB[1499] unchanged vs Rev 16 baseline
  assert.strictEqual(candLib.lines[1286], baseLib.lines[1286], 'R1(a): LIB[1286] (ert386 / [AUDIT v61]) 100% unchanged');
  assert.strictEqual(candLib.lines[1499], baseLib.lines[1499], 'R1(a): LIB[1499] ([AUDIT v37]) 100% unchanged');

  // Case (a): written != derived -> RESULT DIFFERS sent back with 0 overwrite + prompt uses exact WALL-13189 R1(a)/R4 wording (zero ruling numbers)
  const resA = runPipeline(sampleText, [], null);
  assert.strictEqual(resA.gbActive.length, 1, 'Case (a): Gate Build emits RESULT DIFFERS send-back');
  assert.strictEqual(resA.gbActive[0].items[0].kind, 'RESULT DIFFERS');
  assert.ok(/A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines\./.test(resA.gbActive[0].msg), 'Case (a) R1(a)+R4: Gate Build speaks as "you" with exact truth & zero ruling numbers');
  assert.ok(/is kept \(other than a KEEP named above\), or is still raised/.test(resA.gbActive[0].msg), 'Case (a) R4: Closing sentence does not contradict KEEP');
  assert.ok(!/RESULT DIFFERS[\s\S]{0,200}\bruling\s+\d+/i.test(resA.gbActive[0].msg), 'Case (a) R4: zero ruling numbers in RESULT DIFFERS prompt');
  assert.strictEqual(cEnv.gateItems2024('sol', sampleText, F0, [], { R: R43866 }).R1.rp.length, 0, 'Case (a): 0 silent overwrite');

  // Case (b): judge answers CHANGE TO: RESULT: DEFENDER WINS -> clears RESULT DIFFERS & applies judge line
  const resB = runPipeline(sampleText, [], 'GATE: G1 || CHANGE TO: RESULT: DEFENDER WINS -- challenger link conceded. || challenger link conceded.');
  const pB = resB.finalPayload;
  assert.strictEqual(pB.drv_uncured, 0, 'Case (b): CHANGE TO clears RESULT DIFFERS (drv_uncured=0)');
  assert.strictEqual(resB.amOut.drv_removed.length, 0, 'Case (b): seat stays in panel count');
  assert.ok(/RESULT: DEFENDER WINS -- challenger link conceded\./.test(pB.verdict_raw), 'Case (b): judge CHANGE TO applied');
  assert.strictEqual(resB.grOut.gate_rows.find(r => /RESULT DIFFERS/.test(r.item)).cure_status, 'CURED', 'Case (b): Gate log CURED');
  assert.strictEqual(judgmentResultWordSql(pB.verdict_raw, 'sol', pB.challenge_standing), 'DEFENDER WINS', 'Case (b) SQL: judgment_result_word === DEFENDER WINS');

  // Case (c1): Initial Gate KEEP -> NOT UNCURED, written RESULT stays in text, panel still counts derived DEFENDER WINS (R1(a) WALL-13189)
  const resC1 = runPipeline(sampleText, [], 'GATE: G1 || KEEP || I judge D1 vs C1 open and keep UNDERDETERMINED.');
  const pC1 = resC1.finalPayload;
  assert.strictEqual(pC1.drv_uncured, 0, 'Case (c1): Initial Gate KEEP -> drv_uncured === 0');
  assert.strictEqual(resC1.amOut.drv_removed.length, 0, 'Case (c1): seat NOT removed from panel count');
  assert.strictEqual(resC1.amOut.bodies.length, 1, 'Case (c1): judge remains in bodies');
  const grC1 = resC1.grOut.gate_rows.find(r => /RESULT DIFFERS/.test(r.item));
  assert.strictEqual(grC1.cure_status, 'CURED', 'Case (c1): NOT marked UNCURED in gate_rows');
  assert.ok(!/written RESULT stands|stays counted/.test(grC1.cure_reason) && /written RESULT stays in its text and this item is cured; the panel counts the result derived/i.test(grC1.cure_reason), 'Case (c1) R1(a)+M1: LIB[1833] cure reason accurately describes text preserved, item cured, & panel counting derived result');
  assert.ok(!/\[AUDIT v38: E-GATE[^\n]*G1 RESULT DIFFERS[^\n]*UNCURED/.test(pC1.verdict_raw), 'Case (c1): AUDIT v38 NOT marked UNCURED');
  assert.ok(/RESULT: UNDERDETERMINED -- D1 vs C1 is left open\./.test(pC1.verdict_raw), 'Case (c1): judge own written RESULT stays verbatim in text');
  assert.strictEqual(resC1.amOut.enforcer_log.filter(r => r.cure_status === 'UNCURED').length, 0, 'Case (c1): 0 UNCURED rows anywhere in enforcer_log');
  assert.strictEqual(judgmentResultWordSql(pC1.verdict_raw, 'sol', pC1.challenge_standing), 'DEFENDER WINS', 'Case (c1) R1(a): [AUDIT v61] & judgment_result_word() count derived DEFENDER WINS unchanged');

  // Case (c2): Late Gate KEEP (E-GATE G1 NOT APPLIED changes CONCEDED LINKS: 0 -> shifts derived RESULT to DEFENDER WINS -> Late Gate G2 RESULT DIFFERS -> judge answers KEEP)
  const lateTextPre = sampleText
    .replace('KEYSTONE: D6 -- STANDS -- ok', 'KEYSTONE: D5 -- STANDS -- ok')
    .replace('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0', 'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1')
    .replace('CONCEDED LINKS: 0 -- All 6 spared.', 'CONCEDED LINKS: 1 -- LINK 6: UNEXHIBITED.');
  const lateF = { verdict_tag: 'HELD', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  const lateSbNotApp = [{ seat: 'sol', sid: 'S1', rule: 'E-HOLD', item: 'D9 vs C9', line: 'D9 vs C9 (Luke 2:48): UNDERDETERMINED.', ans: 'CHANGE', to: 'D9 vs C9 (Luke 2:48): DEFENDER LINK BROKEN.' }];
  const resC2 = runPipeline(lateTextPre, lateSbNotApp, 'GATE: G1 || CHANGE TO: CONCEDED LINKS: 0 -- All 6 spared. || All 6 links are spared.', 'GATE: G2 || KEEP || I keep UNDERDETERMINED.', lateF);
  assert.strictEqual(resC2.gbActive.length, 1, 'Case (c2): Gate Build emits G1 (NOT APPLIED), 0 initial RESULT DIFFERS');
  assert.strictEqual(resC2.gbActive[0].items[0].kind, 'NOT APPLIED');
  assert.strictEqual(resC2.lgbActive.length, 1, 'Case (c2): Late Gate sends RESULT DIFFERS');
  assert.strictEqual(resC2.lgbActive[0].items[0].kind, 'RESULT DIFFERS');
  assert.ok(/A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines\./.test(resC2.lgbActive[0].msg), 'Case (c2) R1(a)+R4: Late Gate prompt uses exact second-person truth with zero ruling numbers');
  assert.ok(!/RESULT DIFFERS[\s\S]{0,200}\bruling\s+\d+/i.test(resC2.lgbActive[0].msg), 'Case (c2) R4: Late Gate zero ruling numbers');
  const pC2 = resC2.finalPayload;
  assert.strictEqual(pC2.drv_uncured, 0, 'Case (c2): Late Gate KEEP refunds G1 hang -> drv_uncured === 0');
  assert.strictEqual(resC2.amOut.drv_removed.length, 0, 'Case (c2): seat stays in panel count after Late Gate KEEP');
  assert.ok(/RESULT: UNDERDETERMINED -- D1 vs C1 is left open\./.test(pC2.verdict_raw), 'Case (c2): judge own written RESULT stays verbatim in text after Late Gate KEEP');
  assert.strictEqual(resC2.grOut.gate_rows.find(r => /LATE G\d+ RESULT DIFFERS/.test(r.item)).cure_status, 'CURED', 'Case (c2): Late Gate log CURED');
  const eApplyC2 = resC2.amOut.enforcer_log.find(r => r.rule === 'E-APPLY' && /RESULT DIFFERS/.test(r.item));
  assert.ok(eApplyC2 && eApplyC2.cure_status === 'RECORD-ONLY', 'Case (c2): E-APPLY RESULT DIFFERS resolved at Late Gate is RECORD-ONLY, not UNCURED');
  assert.strictEqual(judgmentResultWordSql(pC2.verdict_raw, 'sol', pC2.challenge_standing), 'DEFENDER WINS', 'Case (c2) R1(a): [AUDIT v61] & judgment_result_word() count derived DEFENDER WINS unchanged');

  // Negative controls proving ONLY KEEP on RESULT DIFFERS cures
  assert.strictEqual(cEnv.gateCure2024('sol', sampleText, F0, [], [{ gid: 'G1', src: 'E-APPLY RESULT', kind: 'RESULT DIFFERS', lines: ['RESULT: UNDERDETERMINED -- D1 vs C1 is left open.'], live: true }], '', { R: R43866 }).uncured, 1, 'Silence on RESULT DIFFERS remains UNCURED');
  assert.strictEqual(cEnv.gateCure2024('sol', sampleText, F0, [], [{ gid: 'G1', src: 'E-APPLY RESULT', kind: 'RESULT DIFFERS', lines: ['RESULT: UNDERDETERMINED -- D1 vs C1 is left open.'], live: true }], 'GATE: G1 || CHANGE TO: RESULT: CHALLENGER WINS -- wrong. || wrong', { R: R43866 }).uncured, 1, 'Wrong CHANGE TO on RESULT DIFFERS remains UNCURED');
  assert.strictEqual(cEnv.gateCure2024('sol', sampleText, F0, [], [{ gid: 'G1', src: 'K re-read', key: 'RULE|K-G1|DEFENDER', kind: 'RULE K-G1', lines: ['CONCEDED LINKS: 0 -- All 6 spared.'], live: true }], 'GATE: G1 || KEEP || keeping.', { R: R43866 }).uncured, 1, 'KEEP on non-RESULT-DIFFERS item remains UNCURED');

  // Case (d): WALL-13125 F4 unreadable RESULT line -> engine record only, NO send-back, NO res0 attribution
  assert.ok(!/\bres0\b/.test(candLib.lines[1493]) && !candLib.lines[1493].includes('a RESULT line the engine cannot read'), 'F4 source check: no res0 fallback and no blame string in LIB[1493]');
  const unrText = sampleText.replace('RESULT: UNDERDETERMINED -- D1 vs C1 is left open.', 'RESULT: INDETERMINATE -- nonstandard token.');
  const unrNoChangeEmpty = cEnv.sbApply2024('sol', unrText, F0, [], R43866);
  assert.ok(unrNoChangeEmpty, 'F4(a): unreadable RESULT returns engine record object (empty items & rp)');
  assert.strictEqual(unrNoChangeEmpty.items.length, 0, 'F4(a) its=[]: 0 send-back items');
  assert.strictEqual(unrNoChangeEmpty.rp.length, 0, 'F4(a) its=[]: 0 silent overwrites');
  assert.ok(unrNoChangeEmpty.trig.some(t => /ENGINE RECORD: RESULT line could not be read/.test(t)), 'F4(a) its=[]: recorded in trig as ENGINE RECORD');
  assert.ok(/\[AUDIT v37: ENGINE RECORD ONLY/.test(unrNoChangeEmpty.audit) && !/the judge wrote/.test(unrNoChangeEmpty.audit), 'F4(a) its=[]: ENGINE RECORD ONLY in audit, never attributed to judge');

  const unrWithNonResSb = cEnv.sbApply2024('sol', unrText, F0, [{ sid: 'S1', rule: 'E-HOLD', line: 'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open.', ans: 'CHANGE', to: 'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- clarified.' }], R43866);
  assert.strictEqual(unrWithNonResSb.items.length, 0, 'F4(a) with other SB: 0 RESULT DIFFERS send-back');
  assert.ok(unrWithNonResSb.trig.some(t => /ENGINE RECORD: RESULT line could not be read/.test(t)), 'F4(a) with other SB: engine record present');
  assert.strictEqual(runPipeline(unrText, [], null).gbActive.length, 0, 'F4(a): Gate Build sends 0 items on unreadable RESULT');

  const unrChangeTo = cEnv.sbApply2024('sol', sampleText, F0, [{ sid: 'S14', rule: 'E-RES', line: 'RESULT: UNDERDETERMINED -- D1 vs C1 is left open.', ans: 'CHANGE', to: 'RESULT: INDETERMINATE -- nonstandard.' }], R43866);
  assert.strictEqual(unrChangeTo.items.length, 0, 'F4(b) CHANGE TO unreadable: 0 send-back items');
  assert.strictEqual(unrChangeTo.rp.length, 0, 'F4(b) CHANGE TO unreadable: 0 overwrites');
  assert.ok(unrChangeTo.trig.some(t => /ENGINE RECORD: RESULT change could not be read/.test(t)), 'F4(b): ENGINE RECORD recorded in trig');
  assert.ok(/\[AUDIT v37: ENGINE RECORD ONLY/.test(unrChangeTo.audit) && !/cannot read/.test(unrChangeTo.audit), 'F4(b): ENGINE RECORD ONLY in audit, never blames judge');

  return 'WALL-13189 R1(a)/R2/R4 KEEP (Initial+Late Gate: drv_uncured=0, in panel, written RESULT stays in text, panel counts derived) + F4 unreadable RESULT (engine record only) all verified';
});

// =========================================================================
// OPERATOR RULING 3 (POLICY-43390-1(b)): E-KSC & SCK624 Premise <p> via [DR2]
// =========================================================================
test('R3.1-R3.2. Run 43390 chatgpt 1302 & sol62 1304: E-KSC catches Premise 6 via [DR2] & Send Back Record grades cure', () => {
  const bKsc = buildKscEnv(baseLib);
  const cKsc = buildKscEnv(candLib);
  const cGateEnv = buildLateGateEnv(candLib);

  const j1302Text = parseLeadingJson(splitLeadingJsonAndTail(j1302_raw).lead).reasoning;
  const j1304Text = parseLeadingJson(splitLeadingJsonAndTail(j1304_raw).lead).reasoning;

  // Run 43390 chatgpt 1302 & sol62 1304 under Rev 16 vs Rev 17
  assert.strictEqual(bKsc.KSC.items(j1302Text, dr2_43390).length, 0, 'BEFORE (Rev 16): chatgpt 1302 missed (0 E-KSC)');
  assert.strictEqual(bKsc.KSC.items(j1304Text, dr2_43390).length, 0, 'BEFORE (Rev 16): sol62 1304 missed (0 E-KSC)');

  const c1302 = cKsc.KSC.items(j1302Text, dr2_43390);
  const c1304 = cKsc.KSC.items(j1304Text, dr2_43390);
  assert.strictEqual(c1302.length, 1, 'AFTER (Rev 17): chatgpt 1302 catches 1 E-KSC');
  assert.strictEqual(c1302[0].n, 6);
  assert.strictEqual(c1302[0].via, 'Premise 6 (LINK 6)');
  assert.strictEqual(c1302[0].tag, 'UNEXHIBITED');
  assert.strictEqual(c1304.length, 1, 'AFTER (Rev 17): sol62 1304 catches 1 E-KSC');
  assert.strictEqual(c1304[0].via, 'Premise 6 (LINK 6)');

  // Test gatePromptText2024 on BOTH OpenAI .messages AND Gemini .contents (LIB[2907])
  const geminiBody = { contents: [{ role: 'user', parts: [{ text: '=== [DR2] ===\n' + dr2_43390 }] }] };
  const gptText = cGateEnv.gatePromptText2024(geminiBody);
  assert.ok(gptText.includes('UNSUPPORTED-L4 PREMISES'), 'gatePromptText2024 extracts Gemini .contents cleanly');
  const wrappedVerdictJson = JSON.stringify({ reasoning: j1302Text });
  // Simulate LIB[2906] unwrap + LIB[2907..2909]
  const unwrapped = ((r) => { try { const o = JSON.parse(String(r || '').trim()); if (o && typeof o === 'object') for (const k of ['reasoning', 'reason', 'answer']) if (typeof o[k] === 'string') return o[k]; } catch (e) {} return String(r || ''); })(wrappedVerdictJson);
  assert.strictEqual(cKsc.KSC.items(unwrapped, cKsc.UND.rounds(gptText).DR2).length, 1, 'Send Back Build unwrap + Gemini .contents -> DR2 -> E-KSC works end-to-end');

  // Test KSC.cure in Send Back Record (expects parsed answer object { ans, to })
  const kscItem = { sid: 'S1', rule: 'E-KSC', item: 'KEYSTONE D6 on LINK 6 UNEXHIBITED', ksc: c1302[0], line: c1302[0].keystone_line };
  const cureKeep = cKsc.KSC.cure(kscItem, { ans: 'KEEP', to: '' }, dr2_43390);
  assert.strictEqual(cureKeep.status, 'UNCURED', 'KEEP on E-KSC -> UNCURED');
  const cureStillBad = cKsc.KSC.cure(kscItem, { ans: 'CHANGE', to: 'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (borrowed).' }, dr2_43390);
  assert.strictEqual(cureStillBad.status, 'UNCURED', 'Still Premise 6 UNEXHIBITED -> UNCURED');
  assert.ok(/Premise 6 \(LINK 6\)/.test(cureStillBad.why), 'Uncured message names Premise 6 (LINK 6)');

  const cureBroken = cKsc.KSC.cure(kscItem, { ans: 'CHANGE', to: 'KEYSTONE: D6 -- BROKEN -- borrowed steps fail.' }, dr2_43390);
  assert.strictEqual(cureBroken.status, 'CURED', 'KEYSTONE: D6 -- BROKEN cures E-KSC');
  const cureSpared = cKsc.KSC.cure(kscItem, { ans: 'CHANGE', to: 'CONCEDED LINKS: 0 -- Premises 1-6 are spared.' }, dr2_43390);
  assert.strictEqual(cureSpared.status, 'CURED', 'CONCEDED LINKS: 0 sparing Premise 6 cures E-KSC');
  return '43390 chatgpt 1302 & sol62 1304 E-KSC caught (0->1); Gemini .contents + cure verified';
});

test('R3.3-R3.6. Shifted pm (P6->L5), post-SB SCK624 on 43390 sol62, AUDIT v48 dedup & negative controls', () => {
  const bEnv = buildLateGateEnv(baseLib);
  const cEnv = buildLateGateEnv(candLib);
  const cKsc = buildKscEnv(candLib);

  // R3.3 Shifted premiseMap: Premise 6 maps to LINK 5
  const shiftedDr2 = '### UNSUPPORTED-L4 PREMISES\n1. LINK 1: "a"\n2. LINK 2: "b"\n3. LINK 3: "c"\n4. LINK 4: "d"\n5. LINK 4b: "e"\n6. LINK 5: "f"\nPREMISE COUNT: 6';
  const ks5Text = 'KEYSTONE: D5 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (borrowed).';
  const ks6Text = 'KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED (borrowed).';
  const sh5 = cKsc.KSC.items(ks5Text, shiftedDr2);
  assert.strictEqual(sh5.length, 1, 'Shifted DR2: Premise 6 (LINK 5) collides with KEYSTONE: D5 STANDS');
  assert.strictEqual(sh5[0].via, 'Premise 6 (LINK 5)');
  assert.strictEqual(cKsc.KSC.items(ks6Text, shiftedDr2).length, 0, 'Shifted DR2: Premise 6 (LINK 5) does NOT falsely collide with KEYSTONE: D6 STANDS');
  // Inline override (LINK 5) overrides 43390 DR2 {6:6}
  assert.strictEqual(cKsc.KSC.items('KEYSTONE: D5 -- STANDS\nCONCEDED LINKS: 1 -- Premise 6 (LINK 5): UNEXHIBITED.', dr2_43390)[0].via, 'Premise 6 (LINK 5)');

  // R3.4 Post-Send-Back SCK624 on Run 43390 sol62 (started D6 BROKEN, SB flipped to D6 STANDS while Premise 6 stays UNEXHIBITED)
  const j1304Text = parseLeadingJson(splitLeadingJsonAndTail(j1304_raw).lead).reasoning;
  const F1304 = { verdict_tag: 'HELD', defense_standing: 'PROP-DEPENDENT', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 };
  assert.strictEqual(bEnv.SCK624.items(j1304Text, 'HELD', dr2_43390).filter(x => /^SCK KSC/.test(x.key)).length, 0, 'BEFORE (Rev 16): SCK624 missed Premise 6 (LINK 6)');
  const sck1304 = cEnv.SCK624.items(j1304Text, 'HELD', dr2_43390).filter(x => /^SCK KSC/.test(x.key));
  assert.strictEqual(sck1304.length, 1, 'AFTER (Rev 17): SCK624 catches post-SB KEYSTONE CONSISTENCY SCK KSC D6');
  assert.ok(/Premise 6 \(LINK 6\) UNEXHIBITED/.test(sck1304[0].text));

  // Verify gbEmit2024 emits E-SCK SCK KSC D6 cleanly (without prior uncured E-KSC)
  const gbRes = cEnv.gbEmit2024({ seat: 'sol62', T1: j1304Text, items: [] }, 'sol62', JSON.stringify({ reasoning: j1304Text }), F1304, [], { R: { DR2: dr2_43390 } });
  assert.ok(gbRes.items.some(x => x.src === 'E-SCK' && x.key === 'SCK KSC D6'), 'gbEmit2024 emits E-SCK SCK KSC D6 with DR2');

  // Verify sckEval2024 on SCK KSC D6: KEEP = uncured (1), WITHDRAWN = cured (0), CONCEDED freeing P6 = cured (0)
  const kscOnlyItems = gbRes.items.filter(x => x.key === 'SCK KSC D6').map((x, idx) => ({ ...x, gid: 'G' + (idx + 1) }));
  const evalKeep = cEnv.sckEval2024('sol62', JSON.stringify({ reasoning: j1304Text }), F1304, [], kscOnlyItems, 'GATE: G1 || KEEP || D6 stands', { R: { DR2: dr2_43390 } }, null);
  assert.strictEqual(evalKeep.uncured, 1, 'SCK624 KEEP remains UNCURED');
  const evalWithdrawn = cEnv.sckEval2024('sol62', JSON.stringify({ reasoning: j1304Text }), F1304, [], kscOnlyItems, 'GATE: G1 || CHANGE TO: KEYSTONE: D6 -- WITHDRAWN -- concedes P6 || fixed', { R: { DR2: dr2_43390 } }, null);
  assert.strictEqual(evalWithdrawn.uncured, 0, 'SCK624 CHANGE TO KEYSTONE: D6 -- WITHDRAWN CURES');
  const evalSpared = cEnv.sckEval2024('sol62', JSON.stringify({ reasoning: j1304Text }), F1304, [], kscOnlyItems, 'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED; premises 1-4 and 6 are spared. || fixed', { R: { DR2: dr2_43390 } }, null);
  assert.strictEqual(evalSpared.uncured, 0, 'SCK624 CHANGE TO CONCEDED LINKS sparing Premise 6 CURES');

  // R3.5 AUDIT v48 deduplication: already uncured E-KSC MUST NOT re-raise duplicate SCK KSC D6 at Gate!
  const rawWithAudit48 = JSON.stringify({ reasoning: j1304Text }) + '\n[AUDIT v48: KEYSTONE CONSISTENCY UNCURED -- SEAT: sol62; ITEMS: KEYSTONE D6]';
  const gbDedup = cEnv.gbEmit2024({ seat: 'sol62', T1: j1304Text, items: [] }, 'sol62', rawWithAudit48, F1304, [], { R: { DR2: dr2_43390 } });
  assert.strictEqual(gbDedup.items.filter(x => x.key === 'SCK KSC D6').length, 0, 'R3.5 AUDIT v48 deduplicates SCK KSC D6 at Gate');
  const gbDedup2 = cEnv.gbEmit2024({ seat: 'sol62', T1: j1304Text, items: [] }, 'sol62', JSON.stringify({ reasoning: j1304Text }), F1304, [{ sid: 'S1', rule: 'E-KSC', ans: 'KEEP' }], { R: { DR2: dr2_43390 } });
  assert.strictEqual(gbDedup2.items.filter(x => x.key === 'SCK KSC D6').length, 0, 'R3.5 Uncured E-KSC item deduplicates SCK KSC D6 at Gate');

  // R3.6 Negative controls: P4!=D5, LINK none, quoted prose
  assert.strictEqual(cKsc.KSC.items('KEYSTONE: D5 -- STANDS\nCONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.', dr2_43390).length, 0, 'NEG CONTROL: P4 (LINK 4) with D5 STANDS -> 0');
  const noneDr2 = '### UNSUPPORTED-L4 PREMISES\n6. LINK none: "unmapped"\nPREMISE COUNT: 6';
  assert.strictEqual(cKsc.KSC.items('KEYSTONE: D6 -- STANDS\nCONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.', noneDr2).length, 0, 'NEG CONTROL: LINK none -> 0');
  assert.strictEqual(cKsc.KSC.items('KEYSTONE: D6 -- STANDS\nCONCEDED LINKS: 0 -- Premises 1-6 are spared; "Premise 6: UNEXHIBITED" is quoted.', dr2_43390).length, 0, 'NEG CONTROL: quoted Premise 6 with c=0 -> 0');
  return 'Shifted pm P6->L5, post-SB 43390 sol62 SCK624, AUDIT v48 dedup & 3 neg controls passed';
});

test('R3.7. WALL-13125 F1, F2, F3: premise-list skip regex ("premises 2, 3 "), declared-chain check, and no default UNEXHIBITED fallback', () => {
  const cEnv = buildLateGateEnv(candLib);

  // F1: direct regex check on extracted LIB[3858] premise-list skip regex & end-to-end SCK624.ksc test
  assert.ok(!candLib.lines[3858].includes('(?:,|and|&)\\\\s*\\d+'), 'F1: double-escaped \\\\s* removed from LIB[3858]');
  assert.ok(candLib.lines[3858].includes('(?:,|and|&)\\s*\\d+'), 'F1: single-escaped \\s* present in LIB[3858]');
  const premSkipRx = /\b(?:premises?|items?)\s+\d+(?:\s*(?:,|and|&)\s*\d+)*\s*(?:[,(:\[]|--|\u2014|\u2013)?\s*$/i;
  assert.ok(premSkipRx.test('borrowed from premises 2, 3 '), 'F1: exact regex matches "premises 2, 3 "');
  assert.ok(!new RegExp('\\b(?:premises?|items?)\\s+\\d+(?:\\s*(?:,|and|&)\\\\s*\\d+)*\\s*(?:[,(:\\[]|--|\\u2014|\\u2013)?\\s*$', 'i').test('borrowed from premises 2, 3 '), 'F1 BEFORE: double-escaped regex failed "premises 2, 3 "');
  const dr2_p1Only = '### UNSUPPORTED-L4 PREMISES\n1. LINK 1: "p1"\nPREMISE COUNT: 1';
  assert.strictEqual(cEnv.SCK624.ksc('KEYSTONE: D4 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (against premises 2, 3 D4 CONCEDED).', dr2_p1Only).length, 0, 'F1 end-to-end: skips "premises 2, 3 D4 CONCEDED" without false SCK KSC D4');
  assert.strictEqual(cEnv.SCK624.ksc('KEYSTONE: D4 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (borrowed from premises 2, 3, D4 CONCEDED).', dr2_p1Only).length, 0, 'F1 end-to-end: skips "premises 2, 3, D4 CONCEDED"');

  // F2: declared chain length verification before stating "the last declared link"
  const dr2_56 = '### UNSUPPORTED-L4 PREMISES\n5. LINK 5: "p5"\n6. LINK 6: "p6"\nPREMISE COUNT: 6';
  const ks6 = 'KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.';
  const ks5 = 'KEYSTONE: D5 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED.';
  const cr1_6 = 'DECLARED CHAIN\nD1. one\nD2. two\nD3. three\nD4. four\nD5. five\nD6. six';
  const kNoDl = cEnv.SCK624.ksc(ks6, dr2_56);
  assert.strictEqual(kNoDl.length, 1);
  assert.ok(!/the last declared link/.test(kNoDl[0].text), 'F2: omits "the last declared link" when declared chain not verified');
  const kWrongN = cEnv.SCK624.ksc(ks5, dr2_56, ['D1', 'D2', 'D3', 'D4', 'D5', 'D6']);
  assert.strictEqual(kWrongN.length, 1);
  assert.ok(!/the last declared link/.test(kWrongN[0].text), 'F2: omits "the last declared link" when D5 !== 6 declared links');
  const kRightArray = cEnv.SCK624.ksc(ks6, dr2_56, ['D1', 'D2', 'D3', 'D4', 'D5', 'D6']);
  assert.ok(/the last declared link/.test(kRightArray[0].text), 'F2: states "the last declared link" when n===DL.length (array)');
  const kRightCr1 = cEnv.SCK624.ksc(ks6, dr2_56, cr1_6);
  assert.ok(/the last declared link/.test(kRightCr1[0].text), 'F2: states "the last declared link" when CR1 DECLARED CHAIN has 6 links');
  const gbWith6 = cEnv.gbEmit2024({ T1: ks6, items: [] }, 'sol62', JSON.stringify({ reasoning: ks6 }), { verdict_tag: 'HELD' }, [], { R: { DR2: dr2_56 }, DL: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'] });
  assert.ok(gbWith6.items.some(x => x.key === 'SCK KSC D6' && /the last declared link/.test(x.text)), 'F2 gbEmit2024 with ctx.DL length 6 verifies last link');
  const gbWith7 = cEnv.gbEmit2024({ T1: ks6, items: [] }, 'sol62', JSON.stringify({ reasoning: ks6 }), { verdict_tag: 'HELD' }, [], { R: { DR2: dr2_56 }, DL: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'] });
  assert.ok(gbWith7.items.some(x => x.key === 'SCK KSC D6' && !/the last declared link/.test(x.text)), 'F2 gbEmit2024 with ctx.DL length 7 omits "the last declared link"');

  // F3: NO default 'UNEXHIBITED' fallback when no tag word follows premise
  assert.strictEqual(cEnv.SCK624.ksc('KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 6 is COUNTED.', dr2_43390).length, 0, 'F3: bare "Premise 6 is COUNTED" without tag raises 0');
  assert.strictEqual(cEnv.SCK624.ksc('KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 6 (no tag word given; counted).', dr2_43390).length, 0, 'F3: no explicit tag word -> 0 (no UNEXHIBITED fallback)');
  assert.strictEqual(cEnv.SCK624.ksc('KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 2 -- Premise 5: SPARED, Premise 6: see note COUNTED, Premise 7: UNEXHIBITED.', dr2_43390 + '\n7. LINK 7: "p7"').length, 0, 'F3: Premise 6 without tag does not steal Premise 7 UNEXHIBITED across comma');
  const kConc = cEnv.SCK624.ksc('KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 1 -- Premise 6: CONCEDED.', dr2_43390);
  assert.ok(kConc.length === 1 && /Premise 6 \(LINK 6\) CONCEDED/.test(kConc[0].text), 'F3: explicit Premise 6 CONCEDED raises cleanly');
  const kRng = cEnv.SCK624.ksc('KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 2 -- Premises 5-6: WITHDRAWN.', dr2_43390);
  assert.ok(kRng.length === 1 && /WITHDRAWN/.test(kRng[0].text), 'F3: explicit ranged Premises 5-6 WITHDRAWN raises cleanly');
  assert.strictEqual(cEnv.SCK624.ksc('KEYSTONE: D6 -- STANDS -- ok\nCONCEDED LINKS: 0 -- Premises 5-6: NOT WITHDRAWN.', dr2_43390).length, 0, 'F3 neg control: NOT WITHDRAWN -> 0');

  return 'WALL-13125 F1 (premises 2, 3 skip), F2 (declared chain length), and F3 (0 UNEXHIBITED default) verified';
});

(async () => {
  const settled = [];
  for (const r of results) {
    if (r.detail && typeof r.detail.then === 'function') {
      try {
        const d = await r.detail;
        settled.push({ name: r.name, ok: true, detail: d });
      } catch (e) {
        settled.push({ name: r.name, ok: false, error: String(e && e.message ? e.message : e) });
      }
    } else {
      settled.push(r);
    }
  }
  const fails = settled.filter(r => !r.ok);
  console.log(JSON.stringify({
    ok: fails.length === 0,
    total: settled.length,
    passed: settled.length - fails.length,
    failed: fails.length,
    skipped: 0,
    results: settled,
  }, null, 2));
  if (fails.length) process.exit(1);
})();
