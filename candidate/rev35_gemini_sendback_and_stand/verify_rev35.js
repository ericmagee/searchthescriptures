'use strict';
/**
 * Comprehensive offline verification suite for Revision 35 (REV35-GEMINI-SENDBACK-STAND-SE-C4P):
 *   T1: Exact 13/499 node diff, canonical UTF-8 hashes, byte-exact revert roundtrip
 *   T2: Fix 1 (ASK 485 Gemini body.contents across LIB[1953/1965], LIB[2393/2394], LIB[2886/2887/2890], LIB[2926])
 *   T3: Fix 2 (stand() respecting brk[sd] in LIB[1346] & LIB[1488] on qwen4max 1320 + known-good controls)
 *   T4: Fix 3 (S-E negation + .** boundary on real Run 44708 09_synthesis.md L43 + affirmative positive control)
 *   T5: Fix 4 (/DECLARED CHAIN\b/i across all 15 sites on real Run 44708 02_engine_r1.md Title Case heading)
 *   T6: Formal hygiene (zero new U+2014, zero CR, zero \uXXXX, zero 04.0 reasoning fields)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev35.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev35.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev35_main.json');
const SYNTH_44708 = path.join(ROOT, 'inputs', 'run_44708', '09_synthesis.md');
const DR1_44708 = path.join(ROOT, 'inputs', 'run_44708', '02_engine_r1.md');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function loadREFP(wf) {
  const sl = wf.nodes.find(n => n.name === 'Shared Library');
  const src = C.rebuildIndexed(sl.parameters.jsCode, 'REFP').S;
  const ctx = {};
  vm.runInNewContext(src + '\nthis.REFP = REFP;', ctx);
  return ctx.REFP;
}

function extractC4P(src, REFP) {
  const idx = src.indexOf('const C4P=(()=>{');
  assert(idx >= 0, 'C4P not found');
  const end = src.indexOf('})();', idx);
  assert(end > idx, 'C4P end not found');
  const ctx = { REFP };
  vm.runInNewContext(src.slice(idx, end + 5) + '\nthis.C4P = C4P;', ctx);
  return ctx.C4P;
}

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: candWf } = C.loadWorkflow(fs.readFileSync(CAND_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const baseLib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

  // T1: Exact 16/499 diff, hashes, revert roundtrip
  console.log('--- T1: Exact 16/499 node diff, canonical UTF-8 hashes, revert roundtrip ---');
  assert.strictEqual(baseWf.nodes.length, 499);
  assert.strictEqual(candWf.nodes.length, 499);
  const changed = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    if (JSON.stringify(baseWf.nodes[i]) !== JSON.stringify(candWf.nodes[i])) {
      changed.push(baseWf.nodes[i].name);
    }
  }
  assert.deepStrictEqual(changed.sort(), manifest.nodes_changed.slice().sort());
  assert.strictEqual(changed.length, 16);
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
  console.log('PASS T1: 16/499 nodes modified, canonical UTF-8 hashes verified, revert roundtrip byte-exact');

  // T2: Fix 1 — Gemini body.contents across all 5 Shared Library sites
  console.log('--- T2: Fix 1 (ASK 485 Gemini body.contents across Send Back, Gate, __pt/ABS, fumAsk2024) ---');
  const gemReq = { seat: 'hydrogen', fam: 'gemini', body: { contents: [{ role: 'user', parts: [{ text: 'GEMINI_PROMPT_TEXT' }] }] } };
  const oaiReq = { seat: 'qwen4max', fam: 'openrouter', body: { messages: [{ role: 'user', content: 'OAI_PROMPT_TEXT' }] } };
  const gemReply = { candidates: [{ content: { parts: [{ text: 'thought', thought: true }, { text: 'GEMINI_SB_REPLY' }] } }] };
  const oaiReply = { choices: [{ message: { content: 'OAI_SB_REPLY' } }] };
  const antReply = { content: [{ type: 'text', text: 'ANT_SB_REPLY' }] };

  // LIB[2926]: Send Back Build guard
  function runSendBackGuard(line, j) {
    const ctx = { j, seat: j.seat, list: [{ rule: 'E-ASSUME', item: 'C6' }], not_sent: [], hit: false };
    vm.runInNewContext('for(let _k=0;_k<1;_k++){\n' + line + '\nhit=true;\n}', ctx);
    return { hit: ctx.hit, not_sent: ctx.not_sent.length };
  }
  assert.strictEqual(runSendBackGuard(baseLib.lines[2926], gemReq).hit, false, 'Base LIB[2926] must drop Gemini');
  assert.strictEqual(runSendBackGuard(candLib.lines[2926], gemReq).hit, true, 'Rev35 LIB[2926] must accept Gemini');
  assert.strictEqual(runSendBackGuard(candLib.lines[2926], oaiReq).hit, true, 'Rev35 LIB[2926] must keep OpenAI');

  // LIB[2393..2394]: Gate Build sbTxt + __sbOk
  function runGateGuard(lines, sb, rj, j) {
    const ctx = { sb, rj, j, its: [{ sid: 'S1' }], G: { items: [{ src: 'E-GATE B' }] }, rp: {}, passed: false };
    vm.runInNewContext('(function(){\n' + lines[2393] + '\n' + lines[2394] + '\npassed=true;this.sbTxt=sbTxt;\n}).call(this);', ctx);
    return { passed: ctx.passed, sbTxt: ctx.sbTxt };
  }
  assert.strictEqual(runGateGuard(baseLib.lines, gemReq, gemReply, gemReq).passed, false, 'Base Gate Build must fail Gemini');
  const gGem = runGateGuard(candLib.lines, gemReq, gemReply, gemReq);
  assert.strictEqual(gGem.passed, true, 'Rev35 Gate Build must pass Gemini');
  assert.strictEqual(gGem.sbTxt, 'GEMINI_SB_REPLY', 'Rev35 Gate Build must extract non-thought Gemini text');
  assert.strictEqual(runGateGuard(candLib.lines, oaiReq, oaiReply, oaiReq).sbTxt, 'OAI_SB_REPLY');
  assert.strictEqual(runGateGuard(candLib.lines, oaiReq, antReply, oaiReq).sbTxt, 'ANT_SB_REPLY');

  // LIB[2886..2887]: __pt extraction
  function runPt(lines, j) {
    const ctx = { PB: { judges: [j] }, __p: { judge_seat: j.seat }, out: null };
    vm.runInNewContext('for(let _k=0;_k<1;_k++){\n' + lines[2886] + '\n' + lines[2887] + '\nout=__pt;\n}', ctx);
    return ctx.out;
  }
  assert.strictEqual(runPt(baseLib.lines, gemReq), null);
  assert.strictEqual(runPt(candLib.lines, gemReq), 'GEMINI_PROMPT_TEXT');
  assert.strictEqual(runPt(candLib.lines, oaiReq), 'OAI_PROMPT_TEXT');

  // LIB[1953..1966]: fumAsk2024 Gemini contents support
  const fumSrc = candLib.lines.slice(1953, 1967).join('\n');
  const fumCtx = {
    cureVerdicts: () => [{ rule: 'K-G7', link: 'D5 vs C2', status: 'UNCURED', why: 'no written response', silent: true }],
    cureLines: () => ({ malformed: [] }),
    cureOwn: () => false,
    xkJsonNote: () => '',
  };
  vm.runInNewContext(fumSrc + '\nthis.fumAsk2024 = fumAsk2024;', fumCtx);
  const fumGem = fumCtx.fumAsk2024({ body: gemReq.body, items: [{ rule: 'K-G7' }] }, { ok: true, text: 'CURE_REPLY' }, true);
  assert(fumGem && Array.isArray(fumGem.body.contents) && fumGem.body.contents.length === 3, 'Rev35 fumAsk2024 must append Gemini model+user parts');
  assert.strictEqual(fumGem.body.contents[1].role, 'model');
  assert.strictEqual(fumGem.body.contents[1].parts[0].text, 'CURE_REPLY');

  // LIB[3480]: Late Gate Build guard on Gemini body.contents
  function runLateGateGuard(line, g, r) {
    const ctx = { GB: [g], R: [r], hit: false };
    vm.runInNewContext(line + '\nhit=true;\n});', ctx);
    return ctx.hit;
  }
  assert.strictEqual(runLateGateGuard(baseLib.lines[3480], gemReq, oaiReply), false, 'Base LIB[3480] must drop Gemini Late Gate');
  assert.strictEqual(runLateGateGuard(candLib.lines[3480], gemReq, oaiReply), true, 'Rev35 v2 LIB[3480] must accept Gemini Late Gate');
  assert.strictEqual(runLateGateGuard(candLib.lines[3480], oaiReq, oaiReply), true, 'Rev35 v2 LIB[3480] must keep OpenAI Late Gate');

  // LIB[2912]: LAY.scan __pt extraction on Gemini body.contents
  function runLayPt(line, j) {
    const m = line.match(/const __j=.*?;const __pt=.*?;/);
    assert(m, 'LIB[2912] __pt line not found');
    const ctx = { PB: { judges: [j] }, __p: { judge_seat: j.seat }, out: null };
    vm.runInNewContext(m[0] + '\nout=__pt;', ctx);
    return ctx.out;
  }
  assert.strictEqual(runLayPt(baseLib.lines[2912], gemReq), '', 'Base LIB[2912] returns empty string for Gemini');
  assert.strictEqual(runLayPt(candLib.lines[2912], gemReq), 'GEMINI_PROMPT_TEXT', 'Rev35 v2 LIB[2912] extracts Gemini prompt text');
  assert.strictEqual(runLayPt(candLib.lines[2912], oaiReq), 'OAI_PROMPT_TEXT', 'Rev35 v2 LIB[2912] keeps OpenAI prompt text');

  // Advisory A1: Lazy Accept Reserve / Early Alt / SJ Parse on Gemini body.contents
  for (const nn of ['Lazy Accept Reserve Parse', 'Lazy Accept Early Alt Parse', 'Lazy Accept SJ Parse']) {
    const code = candWf.nodes.find(x => x.name === nn).parameters.jsCode;
    const retLine = code.split('\n').find(l => l.includes('const retBody='));
    assert(retLine, nn + ' retBody line not found');
    const ctx = { ret: true, q: gemReq, e: { text: 'BAD_ACCEPT' }, first: { faults: ['missing line'] }, POSTURE: { RET: () => 'RETRY_PROMPT' } };
    vm.runInNewContext(retLine + '\nthis.retBody = retBody;', ctx);
    assert(ctx.retBody && Array.isArray(ctx.retBody.contents) && ctx.retBody.contents.length === 3, nn + ' must append Gemini contents');
    assert.strictEqual(ctx.retBody.contents[1].role, 'model');
  }
  console.log('PASS T2: All 7 LIB Gemini body.contents sites + 3 Lazy Accept Parse nodes verified with OpenAI/Anthropic preserved');

  // T3: Fix 2 — stand() respecting brk[sd] in LIB[1346] & LIB[1488]
  console.log('--- T3: Fix 2 (stand() respecting brk[sd] on qwen4max 1320 + controls) ---');
  function evalStand(standSrc, { cVal, brkVal, orig, L, unkLen }) {
    const ctx = {
      P: { st: { DEFENSE: { u: 'DEFENSE STANDING: ' + orig } } },
      Lof: () => L,
      c: { DEFENDER: cVal },
      brk: { DEFENDER: brkVal },
      unk: Array(unkLen || 0).fill(1),
    };
    vm.runInNewContext(standSrc + "\nthis.res = stand('DEFENDER','DEFENSE'," + JSON.stringify(orig) + ');', ctx);
    return ctx.res;
  }
  const baseStand1346 = baseLib.lines[1345] + '\n' + baseLib.lines[1346];
  const candStand1346 = candLib.lines[1345] + '\n' + candLib.lines[1346];
  // qwen4max Run 44708 row 1320: c=0, brk=2, orig='PROP-DEPENDENT'
  assert.strictEqual(evalStand(baseStand1346, { cVal: 0, brkVal: 2, orig: 'PROP-DEPENDENT', L: 6 }), 'SELF-SUPPORTED', 'Base LIB[1346] reproduces qwen4max bug');
  assert.strictEqual(evalStand(candStand1346, { cVal: 0, brkVal: 2, orig: 'PROP-DEPENDENT', L: 6 }), 'PROP-DEPENDENT', 'Rev35 v2 LIB[1346] preserves PROP-DEPENDENT when brk>=1');
  assert.strictEqual(evalStand(candStand1346, { cVal: 0, brkVal: 2, orig: 'COLLAPSED', L: 6 }), 'PROP-DEPENDENT', 'Rev35 v2 LIB[1346] simplifies c=0, brk>=1 from COLLAPSED to PROP-DEPENDENT (A2)');
  assert.strictEqual(evalStand(candStand1346, { cVal: 0, brkVal: 0, orig: 'PROP-DEPENDENT', L: 6 }), 'SELF-SUPPORTED', 'Rev35 v2 LIB[1346] returns SELF-SUPPORTED when c=0 & brk=0');
  assert.strictEqual(evalStand(candLib.lines[1488], { cVal: 0, brkVal: 2, orig: 'PROP-DEPENDENT', L: 6 }), 'PROP-DEPENDENT', 'Rev35 v2 LIB[1488] preserves PROP-DEPENDENT when brk>=1');
  assert.strictEqual(evalStand(candLib.lines[1488], { cVal: 0, brkVal: 2, orig: 'COLLAPSED', L: 6 }), 'PROP-DEPENDENT', 'Rev35 v2 LIB[1488] simplifies c=0, brk>=1 from COLLAPSED to PROP-DEPENDENT (A2)');
  assert.strictEqual(evalStand(candLib.lines[1488], { cVal: 0, brkVal: 0, orig: 'PROP-DEPENDENT', L: 6 }), 'SELF-SUPPORTED', 'Rev35 v2 LIB[1488] returns SELF-SUPPORTED when c=0 & brk=0');
  assert.strictEqual(evalStand(candLib.lines[1488], { cVal: 4, brkVal: 2, orig: 'COLLAPSED', L: 6 }), 'COLLAPSED');
  console.log('PASS T3: Both LIB[1346] & LIB[1488] fix qwen4max (c=0, brk=2 -> PROP-DEPENDENT), simplify A2, and preserve c=0, brk=0 -> SELF-SUPPORTED');

  // T4: Fix 3 — S-E negation + .** sentence boundary on real Run 44708 09_synthesis.md
  console.log('--- T4: Fix 3 (S-E negation + .** boundary on Run 44708 09_synthesis.md + positive control) ---');
  function runSE(bsbCode, syText) {
    const lines = bsbCode.split('\n');
    const block = '{\n' + lines.slice(194, 212).join('\n');
    const ctx = {
      SY: syText,
      d: { cr1: '', cr2: '', cr3: '', cr4: '', gr1: '', gr2: '', dr3: '', dr4: '' },
      QF: (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(),
      STOPW: new Set(['the', 'and', 'for', 'that', 'this', 'with']),
      cut: (s) => String(s || '').slice(0, 120),
      SX: [],
    };
    vm.runInNewContext(block, ctx);
    return ctx.SX;
  }
  const baseBsb = baseWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
  const candBsb = candWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
  const synth44708 = fs.readFileSync(SYNTH_44708, 'utf8');
  assert.strictEqual(runSE(baseBsb, synth44708).length, 1, 'Base Build Save Body reproduces Run 44708 S-E false positive');
  assert.strictEqual(runSE(candBsb, synth44708).length, 0, 'Rev35 Build Save Body clears Run 44708 S-E false positive');
  // Positive control: genuine affirmative concession after a prior negated sentence MUST still fire S-E
  const posCtrl = 'No link was dropped. The defender conceded D3 on the chronology.';
  assert.strictEqual(runSE(candBsb, posCtrl).length, 1, 'Rev35 Build Save Body must still catch affirmative concession');
  console.log('PASS T4: Run 44708 09_synthesis.md S-E false positive cleared (1 -> 0); affirmative positive control still caught (1)');

  // T5: Fix 4 — case-insensitive /DECLARED CHAIN\b/i across all 15 sites on real Run 44708 02_engine_r1.md
  console.log('--- T5: Fix 4 (/DECLARED CHAIN\\b/i across all 15 sites on Run 44708 02_engine_r1.md) ---');
  // Confirm zero remaining case-sensitive /DECLARED CHAIN\b/ anywhere in Main + LIB
  for (let i = 0; i < candLib.lines.length; i++) {
    assert(!(candLib.lines[i].includes('/DECLARED CHAIN\\b/') && !candLib.lines[i].includes('/DECLARED CHAIN\\b/i')), 'Case-sensitive DECLARED CHAIN left in LIB[' + i + ']');
  }
  for (const n of candWf.nodes) {
    if (n.name === 'Shared Library') continue;
    const js = (n.parameters && n.parameters.jsCode) || '';
    assert(!(js.includes('/DECLARED CHAIN\\b/') && !js.includes('/DECLARED CHAIN\\b/i')), 'Case-sensitive DECLARED CHAIN left in ' + n.name);
  }
  const dr1Text = fs.readFileSync(DR1_44708, 'utf8');
  const baseREFP = loadREFP(baseWf);
  const candREFP = loadREFP(candWf);
  const baseC4P = extractC4P(baseWf.nodes.find(n => n.name === 'Panel Build').parameters.jsCode, baseREFP);
  assert.strictEqual(baseC4P.clinks({ gr1: dr1Text }).length, 0, 'Base Panel Build reproduces 0 links on Title Case Declared chain');
  const c4pInlineNodes = [
    'Build Synthesis', 'Build Independent Verdict', 'Panel Build',
    'Build Save Body', 'Format Markdown', 'D4 Build', 'D4 Extract', 'C4 Build', 'C4 Extract',
  ];
  for (const nn of c4pInlineNodes) {
    const c4p = extractC4P(candWf.nodes.find(n => n.name === nn).parameters.jsCode, candREFP);
    assert.strictEqual(c4p.clinks({ gr1: dr1Text }).length, 5, 'Rev35 ' + nn + ' expected 5 links on Run 44708 DR1');
  }
  for (const k of ['X2 C4B Extract', 'X2 C4G Extract', 'X2 D4B Extract']) {
    const c4p = extractC4P(C.rebuild(candLib.lines, candLib.map[k]), candREFP);
    assert.strictEqual(c4p.clinks({ gr1: dr1Text }).length, 5, 'Rev35 MAP:' + k + ' expected 5 links on Run 44708 DR1');
  }
  console.log('PASS T5: Zero case-sensitive /DECLARED CHAIN\\b/ remaining; all 12 C4P sites extract 5 links from Run 44708 Title Case DR1 (0 -> 5)');

  // T6: Formal hygiene
  console.log('--- T6: Formal hygiene check ---');
  const patchObj = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  for (const op of patchObj.ops) {
    if (op.replace != null) {
      assert(!op.replace.includes('\u2014'), 'Em dash in ' + op.id);
      assert(!op.replace.includes('\r'), 'CR in ' + op.id);
      assert(!/\\u[0-9a-fA-F]{4}/.test(op.replace), 'BB-4530 \\uXXXX in ' + op.id);
      assert(!/\b(reasoning_effort|thinking_budget|include_reasoning)\b/i.test(op.replace), '04.0 reasoning field in ' + op.id);
    }
  }
  console.log('PASS T6: Zero em dashes, zero CR, zero \\uXXXX, zero 04.0 reasoning fields');
  console.log('\nALL REV 35 VERIFICATION TESTS PASSED (6/6).');
}

main();
