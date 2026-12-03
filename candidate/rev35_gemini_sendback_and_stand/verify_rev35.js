'use strict';
/**
 * Comprehensive offline verification suite for Revision 35 v3 (REV35-V3-GEMINI-SENDBACK-KG7-SE-C4P):
 *   T1: Exact 16/499 node diff, canonical UTF-8 hashes, byte-exact revert roundtrip, LIB 1346/1488 baseline parity
 *   T2: Fix 1 (ASK 485 Gemini body.contents across all 7 Shared Library sites + 3 Lazy Accept Parse nodes)
 *   T3: Fix 2 (K-G7 FORCED-line check at LIB[2094] on REAL Run 44708 gemini drv_removed[0] + hydrogen/qwen4max/argon + edge controls)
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
const RESULT_44708 = path.join(ROOT, 'inputs', 'run_44708', 'debate_result.json');
const JUDGMENTS_44708 = path.join(ROOT, 'inputs', 'run_44708', 'debate_judgments.json');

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

  // T3: Fix 2 — Blocking A (LIB 1346/1488 baseline identity) + Blocking B (K-G7 FORCED-line exemption on real Run 44708 replay + controls)
  console.log('--- T3: Fix 2 (Blocking A LIB[1346/1488] restored + Blocking B K-G7 FORCED check on Run 44708) ---');
  assert.strictEqual(candLib.lines[1346], baseLib.lines[1346], 'Blocking A: LIB[1346] must match baseline 03f82822 byte-for-byte');
  assert.strictEqual(candLib.lines[1488], baseLib.lines[1488], 'Blocking A: LIB[1488] must match baseline 03f82822 byte-for-byte');

  const dr44708 = JSON.parse(fs.readFileSync(RESULT_44708, 'utf8'));
  const dj44708 = JSON.parse(fs.readFileSync(JUDGMENTS_44708, 'utf8'));
  const gemRemoved = dr44708.drv_removed && dr44708.drv_removed[0];
  assert(gemRemoved && gemRemoved.seat === 'gemini', 'Run 44708 drv_removed[0] must be gemini');
  const gemRawVR = String(gemRemoved.verdict_raw || '');
  assert.strictEqual(gemRawVR.length, 39997, 'Run 44708 gemini verdict_raw length expected 39997');
  const forcedAt = gemRawVR.indexOf('FORCED: D5 vs C2');
  assert(forcedAt >= 8700 && forcedAt <= 8720, 'Run 44708 gemini FORCED: D5 vs C2 expected near char 8707, got ' + forcedAt);

  // Build real Run 44708 ptext using rebuilt Panel Build PWL.judgeBlock + rounds from debate_result.json
  const pbCode = candWf.nodes.find(n => n.name === 'Panel Build').parameters.jsCode;
  const pwlStart = pbCode.indexOf('const PWL=(()=>{');
  const pwlEnd = pbCode.indexOf('\nconst __PCL=', pwlStart);
  assert(pwlStart >= 0 && pwlEnd > pwlStart, 'PWL block not found in Panel Build');
  const ctxPB = {};
  vm.runInNewContext(C.rebuild(candLib.lines, candLib.map['REFP']) + '\nconst l2Data=()=>null;\nconst KJV_BOOKS=[];\n' + pbCode.slice(pwlStart, pwlEnd) + '\nthis.PWL=PWL;', ctxPB);
  const ledger44708 = ctxPB.PWL.judgeBlock({
    cr1: dr44708.claude_r1, gr1: dr44708.engine_r1,
    cr2: dr44708.claude_r2, gr2: dr44708.engine_r2,
    cr3: dr44708.challenger_r3, dr3: dr44708.engine_r3,
    cr4: dr44708.challenger_r4,
  });
  const ptext44708 = [
    '=== [CR1] ===\n' + dr44708.claude_r1,
    '=== [DR1] ===\n' + dr44708.engine_r1,
    '=== [CR2] ===\n' + dr44708.claude_r2,
    '=== [DR2] ===\n' + dr44708.engine_r2,
    '=== [CR3] ===\n' + dr44708.challenger_r3,
    '=== [DR3] ===\n' + dr44708.engine_r3,
    '=== [CR4] ===\n' + dr44708.challenger_r4,
    '=== [DR4] ===\n' + dr44708.defender_r4,
    ledger44708,
  ].join('\n\n');

  const loadPayloadsApi = (lib, mapKey) => {
    const src = C.rebuild(lib.lines, lib.map[mapKey]);
    const markers = {
      'Panel Payloads': 'const __VCW=[];',
      'Alternate Payloads': "const __AB=$('Alternate Build')",
      'R2 Alternate Payloads': "const ALTB=$('R2 Alternate Build')",
      'Extract Independent Verdict': 'PRS_CTX.R=ciRounds(drvPromptText(',
    };
    const cutAt = src.indexOf(markers[mapKey]);
    assert(cutAt > 0, 'Cut marker not found for MAP ' + mapKey);
    const slice = src.slice(0, cutAt);
    const mock$ = () => ({ isExecuted: false, first: () => ({ json: { run_token: dr44708.run_token, debate_id: dr44708.id, judges: [], slots: [], substitute: null } }), all: () => [] });
    const mockInput = { first: () => ({ json: { choices: [{ message: { content: 'UNKNOWN' } }] } }) };
    const ctx = { $: mock$, $input: mockInput };
    vm.runInNewContext(slice + '\nthis.api={drvCheck,drvBroken,__kfHas,drvLinkMap,drvLinks,ciRounds,PRS_CTX,verdict:typeof verdict==="function"?verdict:null};', ctx);
    ctx.api.PRS_CTX.R = ctx.api.ciRounds(ptext44708);
    return ctx.api;
  };
  const basePP = loadPayloadsApi(baseLib, 'Panel Payloads');
  const candPP = loadPayloadsApi(candLib, 'Panel Payloads');

  // Verify real Run 44708 ledger maps LINK 5 -> premise 1
  assert.strictEqual(JSON.stringify(candPP.drvLinkMap(ptext44708)['5']), '[1]', 'Run 44708 ledger must map LINK 5 to premise 1');

  const gemJsonStr = gemRawVR.slice(0, gemRawVR.indexOf('\n\n[AUDIT'));
  const gemV = candPP.verdict('gemini', gemJsonStr);
  const gemWT = gemV.reasoning;
  const gemCP = { DEFENDER: gemV.counted_premises_defender, CHALLENGER: gemV.counted_premises_challenger };
  const dl44708 = candPP.drvLinks(ptext44708);

  // Baseline control: reproduces K-G7 false raise on Run 44708 gemini drv_removed[0]
  const baseGemDrv = basePP.drvCheck(gemWT, gemV.conceded_links, gemV.challenger_conceded_links, gemV.defense_standing, gemV.challenge_standing, true, dl44708);
  const baseGemDB = basePP.drvBroken(gemWT, gemV.conceded_links, gemV.defense_standing, baseGemDrv.items, gemV.challenger_conceded_links, gemV.challenge_standing, ptext44708, gemCP);
  assert.strictEqual(baseGemDB.items.length, 1, 'Baseline must reproduce Run 44708 K-G7 false raise');
  assert.strictEqual(baseGemDB.items[0].rule, 'K-G7');
  assert.strictEqual(baseGemDB.items[0].link, 'D5 vs C2');

  // (a) Positive replay: actual Run 44708 drv_removed[0].verdict_raw unchanged -> 0 K-G7 violations
  const candGemDrv = candPP.drvCheck(gemWT, gemV.conceded_links, gemV.challenger_conceded_links, gemV.defense_standing, gemV.challenge_standing, true, dl44708);
  const candGemDB = candPP.drvBroken(gemWT, gemV.conceded_links, gemV.defense_standing, candGemDrv.items, gemV.challenger_conceded_links, gemV.challenge_standing, ptext44708, gemCP);
  assert.strictEqual(candGemDB.items.length, 0, 'Rev35 v3 must raise 0 K-G7 on unchanged Run 44708 gemini');
  assert.strictEqual(candGemDB.marks.length, 0, 'Rev35 v3 must emit 0 K-G7 marks on unchanged Run 44708 gemini');

  // (b) Negative replay: same drv_removed[0].verdict_raw with FORCED: D5 vs C2 line stripped -> K-G7 IS raised for D5 vs C2
  const strippedRawVR = gemRawVR.split('\n').map(l => l.replace(/\\nFORCED: D5 vs C2[^\n]*?(?=\\n[A-Z])/g, '')).join('\n');
  assert(strippedRawVR.indexOf('FORCED: D5 vs C2') < 0 || strippedRawVR.indexOf('FORCED: D5 vs C2') !== forcedAt, 'Must strip initial FORCED: D5 vs C2 line');
  const strippedV = candPP.verdict('gemini', strippedRawVR.slice(0, strippedRawVR.indexOf('\n\n[AUDIT')));
  assert(!strippedV.reasoning.includes('FORCED: D5 vs C2'), 'Stripped reasoning must have no FORCED: D5 vs C2 line');
  const negDrv = candPP.drvCheck(strippedV.reasoning, strippedV.conceded_links, strippedV.challenger_conceded_links, strippedV.defense_standing, strippedV.challenge_standing, true, dl44708);
  const negDB = candPP.drvBroken(strippedV.reasoning, strippedV.conceded_links, strippedV.defense_standing, negDrv.items, strippedV.challenger_conceded_links, strippedV.challenge_standing, ptext44708, { DEFENDER: strippedV.counted_premises_defender, CHALLENGER: strippedV.counted_premises_challenger });
  assert.strictEqual(negDB.items.length, 1, 'Negative control with FORCED stripped must raise K-G7');
  assert.strictEqual(negDB.items[0].rule, 'K-G7');
  assert.strictEqual(negDB.items[0].link, 'D5 vs C2');
  assert.strictEqual(negDB.items[0].premise, 1);

  // Also check other 3 Run 44708 panel judges (hydrogen, qwen4max, argon) raise 0 K-G7 with candidate
  for (const row of dj44708) {
    const rvr = String(row.verdict_raw || '');
    const rv = candPP.verdict(row.judge_seat, rvr.slice(0, rvr.indexOf('\n\n[AUDIT')));
    const rdrv = candPP.drvCheck(rv.reasoning, rv.conceded_links, rv.challenger_conceded_links, rv.defense_standing, rv.challenge_standing, true, dl44708);
    const rdb = candPP.drvBroken(rv.reasoning, rv.conceded_links, rv.defense_standing, rdrv.items, rv.challenger_conceded_links, rv.challenge_standing, ptext44708, { DEFENDER: rv.counted_premises_defender, CHALLENGER: rv.counted_premises_challenger });
    assert.strictEqual(rdb.items.length, 0, 'Run 44708 ' + row.judge_seat + ' must have 0 K-G7 with Rev35 v3');
  }

  // Edge controls: markdown/Commitment format, retracted, restated, malformed, wrong side, Challenger FORCED, and all 4 MAPs
  const synthBase = strippedV.reasoning;
  const runSynth = (extraLine, chMode) => {
    const t = synthBase + '\n' + extraLine;
    return candPP.drvBroken(t, 0, 'PROP-DEPENDENT', [], 0, 'SELF-SUPPORTED', ptext44708, { DEFENDER: [], CHALLENGER: [] });
  };
  const validMd = '- **FORCED (Commitment 3):** **D5 vs. C2** -- **MEANS** [DR2]: "a" -- **ANSWER** [CR4]: "b" -- **FAILS**: "b"';
  assert.strictEqual(runSynth(validMd).items.length, 0, 'Markdown + Commitment FORCED line must skip K-G7');
  assert.strictEqual(runSynth('RETRACTED: FORCED: D5 vs C2 -- MEANS [DR2]: "a" -- ANSWER [CR4]: "b" -- FAILS: "b"').items.length, 1, 'RETRACTED: FORCED single-line must NOT skip K-G7');
  assert.strictEqual(runSynth('FORCED: D5 vs C2 -- MEANS [DR2]: "a" -- ANSWER [CR4]: "b" -- FAILS: "b"\n- RETRACTED: FORCED: D5 vs C2').items.length, 1, 'Separate-line RETRACTED: FORCED must NOT skip K-G7');
  assert.strictEqual(runSynth('FORCED: D5 vs C2 -- MEANS [DR2]: "a" -- ANSWER [CR4]: "b" -- FAILS: "b"\nRETRACTED: D5 vs C2').items.length, 1, 'Separate-line RETRACTED: <pair> must NOT skip K-G7');
  assert.strictEqual(runSynth('RESTATED: FORCED: D5 vs C2 -- MEANS [DR2]: "a" -- ANSWER [CR4]: "b" -- FAILS: "b"').items.length, 1, 'RESTATED: FORCED must NOT skip K-G7');
  assert.strictEqual(runSynth('FORCED: D5 vs C2 -- MEANS [DR2]: "a" -- ANSWER [CR4]: "b"').items.length, 1, 'Malformed FORCED missing FAILS must NOT skip K-G7');
  assert.strictEqual(runSynth('FORCED: D5 vs C2 -- MEANS [CR2]: "a" -- ANSWER [DR3]: "b" -- FAILS: "b"').items.length, 1, 'Wrong-side [CR2] FORCED on DEFENDER LINK BROKEN must NOT skip K-G7');
  const chLine = 'D2 vs C3 (Acts 2:30): CHALLENGER LINK BROKEN -- left unanswered by challenger';
  const chForced = 'FORCED: D2 vs C3 -- MEANS [CR1]: "a" -- ANSWER [DR2]: "b" -- FAILS: "b"';
  assert.strictEqual(candPP.drvBroken(chLine, 0, 'SELF-SUPPORTED', [], 0, 'PROP-DEPENDENT', ptext44708, null).items.length, 1, 'CHALLENGER without FORCED must raise K-G7');
  assert.strictEqual(candPP.drvBroken(chLine + '\n' + chForced, 0, 'SELF-SUPPORTED', [], 0, 'PROP-DEPENDENT', ptext44708, null).items.length, 0, 'CHALLENGER with [CR1] FORCED must skip K-G7');

  // Verify all other 3 MAPs using drvBroken ('Alternate Payloads', 'R2 Alternate Payloads', 'Extract Independent Verdict') behave identically
  for (const mk of ['Alternate Payloads', 'R2 Alternate Payloads', 'Extract Independent Verdict']) {
    const api = loadPayloadsApi(candLib, mk);
    const outOk = api.drvBroken(gemWT, gemV.conceded_links, gemV.defense_standing, candGemDrv.items, gemV.challenger_conceded_links, gemV.challenge_standing, ptext44708, gemCP);
    const outNeg = api.drvBroken(strippedV.reasoning, strippedV.conceded_links, strippedV.defense_standing, negDrv.items, strippedV.challenger_conceded_links, strippedV.challenge_standing, ptext44708, { DEFENDER: strippedV.counted_premises_defender, CHALLENGER: strippedV.counted_premises_challenger });
    assert.strictEqual(outOk.items.length, 0, mk + ' positive Run 44708 replay must raise 0 K-G7');
    assert.strictEqual(outNeg.items.length, 1, mk + ' negative Run 44708 replay must raise K-G7');
  }
  console.log('PASS T3: LIB[1346/1488] baseline-exact; Run 44708 gemini replay (FORCED at char ' + forcedAt + ') 1->0 K-G7 + stripped negative control ->1 K-G7; 4/4 MAPs + all controls verified');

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
