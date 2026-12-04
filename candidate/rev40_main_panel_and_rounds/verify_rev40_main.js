'use strict';
/**
 * Adversarial Offline Verification & §29 WRONG-IF Suite for Revision 40 Main
 * Package: REV40-MAIN-PANEL-AND-ROUNDS
 * Zero live n8n, Supabase, or git writes.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');
const { unpack } = require('../../tools/unpack_lib.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev38_39_readback.json');
const CAND_PATH = path.join(__dirname, 'wf_main_rev40.json');
const OPS_PATH = path.join(__dirname, 'ops_rev40_main.json');
const REV_PATH = path.join(__dirname, 'revert_rev40_main.json');
const RUN_45020 = path.join(ROOT, 'inputs', 'run_45020');

let passed = 0;
function test(name, fn) {
  process.stdout.write(`- [TEST] ${name} ... `);
  const out = fn();
  passed++;
  console.log('PASS' + (out ? ' (' + out + ')' : ''));
}

function getNode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  assert(n, 'Missing node: ' + name);
  return n;
}

function applyPartialOps(wfObj, ops) {
  const wf = JSON.parse(JSON.stringify(wfObj));
  for (const op of ops) {
    if (op.type === 'updateNode') {
      const n = wf.nodes.find(x => x.id === op.nodeId || x.name === op.nodeName);
      assert(n, 'updateNode missing: ' + op.nodeName);
      assert(op.updates && op.updates.parameters && !('parameters' in op.updates.parameters), 'Invalid nested parameters on ' + op.nodeName);
      for (const k of Object.keys(n.parameters || {})) {
        assert(k in op.updates.parameters, 'updateNode strips parameter key "' + k + '" on ' + op.nodeName);
      }
      n.parameters = JSON.parse(JSON.stringify(op.updates.parameters));
    } else if (op.type === 'addNode') {
      assert(!wf.nodes.some(x => x.name === op.node.name || x.id === op.node.id), 'Duplicate addNode: ' + op.node.name);
      wf.nodes.push(JSON.parse(JSON.stringify(op.node)));
    } else if (op.type === 'removeNode') {
      const idx = wf.nodes.findIndex(x => x.id === op.nodeId || x.name === op.nodeName);
      assert(idx >= 0, 'removeNode missing: ' + op.nodeName);
      wf.nodes.splice(idx, 1);
      delete wf.connections[op.nodeName];
    } else if (op.type === 'removeConnection') {
      const arr = wf.connections[op.source][op.sourceOutput][op.sourceIndex];
      const remIdx = arr.findIndex(e => e.node === op.target && (e.type || 'main') === op.targetInput && (e.index || 0) === op.targetIndex);
      assert(remIdx >= 0, 'removeConnection missing: ' + op.source + ' -> ' + op.target);
      arr.splice(remIdx, 1);
    } else if (op.type === 'addConnection') {
      if (!wf.connections[op.source]) wf.connections[op.source] = { main: [] };
      const mains = wf.connections[op.source][op.sourceOutput];
      while (mains.length <= op.sourceIndex) mains.push([]);
      mains[op.sourceIndex].push({ node: op.target, type: op.targetInput, index: op.targetIndex });
    } else {
      throw new Error('Unknown op type: ' + op.type);
    }
  }
  return wf;
}

function makeDollar(nodesMap, customData) {
  return (name) => {
    if (!(name in nodesMap)) return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    const val = nodesMap[name];
    return {
      isExecuted: val !== '__UNEXECUTED__',
      params: val && val.params ? val.params : undefined,
      first: () => ({ json: Array.isArray(val) ? val[0] : val }),
      all: () => (Array.isArray(val) ? val.map(x => ({ json: x })) : [{ json: val }]),
    };
  };
}

function evalN8nExpr(exprStr, ctx) {
  let code = String(exprStr).trim();
  if (code.startsWith('={{')) code = code.slice(3);
  if (code.endsWith('}}')) code = code.slice(0, -2);
  code = code.trim();
  return vm.runInNewContext(code, {
    Set, Map, RegExp, Array, Object, String, Number, Boolean, Math, JSON, Date, Error,
    ...ctx,
  });
}

function runCodeNode(jsCode, dollarMap, inputItems) {
  const wrapped = '(async function(){' + jsCode + '\n})()';
  const $input = {
    first: () => inputItems[0] || { json: {} },
    all: () => inputItems,
  };
  const customStore = new Map();
  const $execution = {
    id: 'test-exec-45020',
    customData: { set: (k, v) => customStore.set(k, v), get: k => customStore.get(k) },
  };
  const ctx = {
    $: makeDollar(dollarMap, customStore),
    $input,
    $json: (inputItems[0] && inputItems[0].json) || {},
    $execution,
    $prevNode: { name: 'Panel Check' },
    Set, Map, RegExp, Array, Object, String, Number, Boolean, Math, JSON, Date, Error,
  };
  // Node code runs sync inside async wrapper when no top-level await is used; inspect via VM synchronously by wrapping if non-async
  if (/\bawait\b/.test(jsCode)) throw new Error('Async node not expected in harness');
  return JSON.parse(JSON.stringify(vm.runInNewContext('(function(){' + jsCode + '\n})()', ctx)));
}

console.log('=== REV40-MAIN-PANEL-AND-ROUNDS VERIFICATION SUITE ===');
const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
const candRaw = fs.readFileSync(CAND_PATH, 'utf8');
const baseLoad = C.loadWorkflow(baseRaw);
const candLoad = C.loadWorkflow(candRaw);
const baseWf = baseLoad.wf;
const candWf = candLoad.wf;
const opsJson = JSON.parse(fs.readFileSync(OPS_PATH, 'utf8'));
const revJson = JSON.parse(fs.readFileSync(REV_PATH, 'utf8'));

test('01 unpack_lib V1..V5 & Shared Library exact parity', () => {
  const { report } = unpack(CAND_PATH, null);
  assert.strictEqual(report.ok, true, 'unpack_lib failures: ' + report.failures.join('; '));
  assert.strictEqual(candWf.nodes.length, 504);
  assert.strictEqual(baseWf.nodes.length, 500);
  const bSl = getNode(baseWf, 'Shared Library').parameters.jsCode;
  const cSl = getNode(candWf, 'Shared Library').parameters.jsCode;
  assert.strictEqual(cSl, bSl, 'Shared Library byte mismatch');
  assert.strictEqual(candWf.nodes.findIndex(x => x.name === 'C2B Extract') >= 0, true);
  assert.strictEqual(C.isStub(getNode(candWf, 'C2B Extract').parameters.jsCode), true, 'C2B Extract must still verify as stub');
  return `nodes=${candWf.nodes.length}, V1-V5 ok=true, Shared Library 100% unchanged`;
});

test('02 apply + revert round-trip reproduces base SHA-256 identically & zero unintended edits', () => {
  const applied = applyPartialOps(baseWf, opsJson.operations);
  const appliedFull = baseLoad.wrapper ? { ...baseLoad.wrapper, workflow: applied } : applied;
  assert.strictEqual(JSON.stringify(appliedFull), candRaw, 'ops_rev40_main apply != wf_main_rev40.json');

  const reverted = applyPartialOps(applied, revJson.operations);
  const revertedFull = baseLoad.wrapper ? { ...baseLoad.wrapper, workflow: reverted } : reverted;
  // Normalize key order via canonical JSON.stringify matching base format
  const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
  assert.strictEqual(JSON.stringify(revertedFull), JSON.stringify(JSON.parse(baseRaw)), 'revert != base');
  assert.strictEqual(sha(JSON.stringify(revertedFull)), sha(JSON.stringify(JSON.parse(baseRaw))));

  // Verify ALL non-target nodes are 100% identical to base
  const allowedChanged = new Set(['Init with Guards', 'C2B Extract', 'Build Save Body', 'Panel Judges Done?', 'Panel Reserve openrouter']);
  for (const bNode of baseWf.nodes) {
    if (allowedChanged.has(bNode.name)) continue;
    const cNode = getNode(candWf, bNode.name);
    assert.deepStrictEqual(cNode, bNode, 'Unintended modification to node: ' + bNode.name);
  }
  return `apply===cand exact, revert===base exact, 495 unchanged nodes deepStrictEqual`;
});

test('03 Hygiene & WALL-14104 4c compliance (zero added Em Dash, zero doctrinal additions)', () => {
  const occ = (s, sub) => s.split(sub).length - 1;
  for (const nm of ['Init with Guards', 'C2B Extract', 'Build Save Body', 'Panel Judges Done?', 'Panel Reserve openrouter']) {
    const bStr = JSON.stringify(getNode(baseWf, nm));
    const cStr = JSON.stringify(getNode(candWf, nm));
    assert.strictEqual(occ(cStr, '\u2014'), occ(bStr, '\u2014'), 'Added Em Dash in ' + nm);
  }
  for (const nm of ['Partial Judgments Collect', 'Partial Judgments Any?', 'Split Partial Judgments', 'Write Partial Judgments']) {
    assert.strictEqual(/\u2014/.test(JSON.stringify(getNode(candWf, nm))), false, 'Em Dash in added node ' + nm);
  }
  const bIg = getNode(baseWf, 'Init with Guards').parameters.jsCode;
  const cIg = getNode(candWf, 'Init with Guards').parameters.jsCode;
  const l2AuthLive = "A Hebrew or Greek word [L2] counts only as the word that stands behind a KJV verse the same block quotes, and it never replaces the KJV's English.";
  const l2FidLive = '[L2] FIDELITY. An [L2] meaning is the lexicon gloss as served, in its own words, or a shortened run of them marked with "...".';
  assert.strictEqual(occ(cIg, l2AuthLive), occ(bIg, l2AuthLive), 'TEXTAUTH [L2] line must match live byte-identically');
  assert.strictEqual(occ(cIg, l2FidLive), occ(bIg, l2FidLive), '[L2] FIDELITY must match live byte-identically');
  assert.strictEqual(occ(cIg, 'quote the lexicon gloss whole'), 0, 'Must not add whole-gloss rule to Init with Guards');
  assert.strictEqual(occ(cIg, 'G4905'), occ(bIg, 'G4905'), 'Must add 0 G4905 occurrences');
  assert.strictEqual(occ(cIg, 'Matthew 1:20'), occ(bIg, 'Matthew 1:20'), 'Must add 0 Matthew 1:20 occurrences');
  return '0 added em-dash across all edited/added blocks, 0 new G4905/Matthew 1:20, [L2] unchanged vs live';
});

test('04 WIF-1 Panel Judges Done? 980000->1560000 & Panel Reserve openrouter 900000->1500000', () => {
  const pjd = getNode(candWf, 'Panel Judges Done?');
  const expr = pjd.parameters.conditions.conditions[0].leftValue;
  assert.strictEqual(expr.includes('> 1560000'), true);
  assert.strictEqual(expr.includes('980000'), false);

  const now0 = 1700000000000;
  const runExpr = (slotsLen, parallelErrs, elapsedMs) => evalN8nExpr(expr, {
    $json: { slots: Array.from({ length: slotsLen }, (_, i) => i + 1) },
    $: makeDollar({
      'Panel Judges Parallel': Array.from({ length: 3 }, (_, i) => (i < parallelErrs ? { error: 'err' } : { ok: true })),
      'Panel Judges Prep': { ppj_t0: now0 },
    }),
    Date: { now: () => now0 + elapsedMs },
  });

  assert.strictEqual(runExpr(3, 0, 10000), true, 'n=3 early exit at 10s must be true');
  assert.strictEqual(runExpr(2, 1, 10000), true, 'n=2+d=1 early exit at 10s must be true');
  assert.strictEqual(runExpr(2, 0, 981000), false, 'n=2 @ 981s must NOT exit prematurely');
  assert.strictEqual(runExpr(2, 0, 1500000), false, 'n=2 @ 25m must still wait for 26m poll');
  assert.strictEqual(runExpr(2, 0, 1560001), true, 'n=2 @ 26m+1ms must exit');

  assert.strictEqual(getNode(candWf, 'Panel Reserve openrouter').parameters.options.timeout, 1500000);
  // Check other non-targeted panel timeouts remain intentional
  assert.strictEqual(getNode(candWf, 'Panel Judges Poll').parameters.options.timeout, 30000);
  return 'early exit @10s=true, @981s/@1500s=false, @1560.001s=true, Reserve=1500000ms';
});

test('05 WIF-2 N2 Partial Stored Panel Judgments (Run 45020 replay + all failure & guard controls)', () => {
  const ppj = JSON.parse(fs.readFileSync(path.join(RUN_45020, 'ppj_replies.json'), 'utf8'));
  const qwenReply = JSON.parse(ppj.find(x => x.seat === 'qwen4max').response_text);
  const minimaxReply = JSON.parse(ppj.find(x => x.seat === 'minimax4').response_text);
  const grokErrReply = JSON.parse(ppj.find(x => x.seat === 'grok').response_text);

  const collectCode = getNode(candWf, 'Partial Judgments Collect').parameters.jsCode;
  const anyNode = getNode(candWf, 'Partial Judgments Any?');
  const splitCode = getNode(candWf, 'Split Partial Judgments').parameters.jsCode;
  const writeNode = getNode(candWf, 'Write Partial Judgments');
  const dryNode = getNode(candWf, 'Dry Failed?');
  const slParam = { params: { jsCode: getNode(candWf, 'Shared Library').parameters.jsCode } };

  // Structural checks on N2 wiring & safety
  assert.strictEqual(writeNode.onError, 'continueRegularOutput', 'Write Partial Judgments must continueRegularOutput');
  assert.strictEqual(writeNode.parameters.url, 'https://bhffmkginddovmdcpnty.supabase.co/rest/v1/rpc/record_debate_judgment');
  assert.deepStrictEqual(writeNode.credentials, getNode(baseWf, 'Write Judgment 1').credentials);
  assert.strictEqual(candWf.connections['Dry Failed?'].main[0][0].node, 'Dry Failure Stop');
  assert.strictEqual(candWf.connections['Dry Failed?'].main[1][0].node, 'Partial Judgments Collect');
  assert.strictEqual(candWf.connections['Write Partial Judgments'].main[0][0].node, 'Panel Tokens');
  // Never connects to Derive Outcome
  for (const nName of ['Partial Judgments Collect', 'Partial Judgments Any?', 'Split Partial Judgments', 'Write Partial Judgments']) {
    assert.strictEqual(JSON.stringify(candWf.connections[nName]).includes('Derive Outcome'), false);
  }

  const pbMock = {
    debate_id: '0d130e9b-4d5d-4efd-992d-174875a4c41d',
    judges: [
      { seat: 'qwen4max', api_model: 'qwen/qwen4-max' },
      { seat: 'minimax4', api_model: 'minimax/minimax-m4' },
      { seat: 'grok', api_model: 'x-ai/grok-4.7' },
    ],
  };

  // Case A: Exact Run 45020 failure mode (qwen4max valid, minimax4 missing at cutoff, grok timed out 900s)
  const outA = runCodeNode(collectCode, {
    'Init Seats': { run_token: 'ODV1-45020-3jbzlxs3', dry: false },
    'Check Save': { debate_id: pbMock.debate_id },
    'Panel Build': pbMock,
    'Panel Judge 1 openrouter': qwenReply,
    'Panel Judge 2 openrouter': { error: { message: 'pkgPPJ transport: no reply stored for slot 2', ppj_transport: true } },
    'Panel Judge 3 openrouter': grokErrReply,
    'Shared Library': slParam,
  }, [{ json: { panel_failed: true } }]);
  const jA = outA[0].json;
  assert.strictEqual(jA.has_valid, true);
  assert.strictEqual(jA.count, 1);
  assert.deepStrictEqual(jA.seats, ['qwen4max']);
  const pA = JSON.parse(jA.bodies[0]).payload;
  assert.strictEqual(pA.debate_id, pbMock.debate_id);
  assert.strictEqual(pA.judge_seat, 'qwen4max');
  assert.strictEqual(pA.verdict_tag, 'BROKEN');
  assert.strictEqual(pA.drv_uncured, null);
  assert(pA.conceded_split && pA.conceded_split.reader === 'pkgCLR', 'Must populate conceded_split via Shared Library CLR/__CSP');
  const splitA = runCodeNode(splitCode, {}, outA);
  assert.strictEqual(splitA.length, 1);
  assert.strictEqual(JSON.parse(splitA[0].json.body).payload.drv_uncured, null);
  assert.strictEqual(evalN8nExpr(anyNode.parameters.conditions.conditions[0].leftValue, { $json: jA }), true);

  // Case B: Late failure at Reserve (2 seats valid: qwen4max + minimax4, Reserve fails)
  const outB = runCodeNode(collectCode, {
    'Init Seats': { run_token: 'ODV1-45020-testB', dry: false },
    'Check Save': { debate_id: pbMock.debate_id },
    'Panel Build': pbMock,
    'Panel Check': { sub: { slot: 2, failed_seat: 'grok', substitute: 'opus' } },
    'Reserve Build': { seat: 'opus', api_model: 'anthropic/claude-opus-4.6' },
    'Panel Judge 1 openrouter': qwenReply,
    'Panel Judge 2 openrouter': minimaxReply,
    'Panel Judge 3 openrouter': grokErrReply,
    'Panel Reserve openrouter': { error: { message: 'timeout' } },
    'Shared Library': slParam,
  }, [{ json: { panel_failed: true } }]);
  assert.strictEqual(outB[0].json.count, 2);
  assert.deepStrictEqual(outB[0].json.seats, ['qwen4max', 'minimax4']);
  for (const b of outB[0].json.bodies) assert.strictEqual(JSON.parse(b).payload.drv_uncured, null);

  // Case C: Dry run negative control (Dry Failed? routes true -> Dry Failure Stop, AND Partial Judgments Collect skips)
  assert.strictEqual(evalN8nExpr(dryNode.parameters.conditions.conditions[0].leftValue, { $: makeDollar({ 'Init Seats': { dry: true } }) }), true);
  const outC = runCodeNode(collectCode, { 'Init Seats': { run_token: 'DRY', dry: true }, 'Panel Build': pbMock, 'Panel Judge 1 openrouter': qwenReply, 'Shared Library': slParam }, [{}]);
  assert.strictEqual(outC[0].json.has_valid, false);
  assert.strictEqual(outC[0].json.source, 'dry_skip');

  // Case D: Zero valid judgments (all 3 fail -> routes false to Panel Tokens cleanly, zero item drop)
  const outD = runCodeNode(collectCode, {
    'Init Seats': { run_token: 'ALLFAIL', dry: false },
    'Check Save': { debate_id: pbMock.debate_id },
    'Panel Build': pbMock,
    'Panel Judge 1 openrouter': { error: 'err1' },
    'Panel Judge 2 openrouter': { error: 'err2' },
    'Panel Judge 3 openrouter': grokErrReply,
    'Shared Library': slParam,
  }, [{}]);
  assert.strictEqual(outD[0].json.has_valid, false);
  assert.strictEqual(outD[0].json.count, 0);
  assert.strictEqual(evalN8nExpr(anyNode.parameters.conditions.conditions[0].leftValue, { $json: outD[0].json }), false);

  // Case E: Late failure AFTER Write Judgment 1 already succeeded and Write Judgment 2 errored (#1090 safeguard 1) + numeric drv_uncured preserved on bodies path
  const makeBody = (seat, du) => JSON.stringify({ payload: { debate_id: pbMock.debate_id, judge_seat: seat, verdict_tag: 'HELD', drv_uncured: du } });
  const outE = runCodeNode(collectCode, {
    'Init Seats': { run_token: 'WJ2FAIL', dry: false },
    'Check Save': { debate_id: pbMock.debate_id },
    'Panel Build': pbMock,
    'Alternate Merge': { debate_id: pbMock.debate_id, bodies: [makeBody('qwen4max', 0), makeBody('minimax4', 0), makeBody('grok', 2)] },
    'Write Judgment 1': { recorded: true },
    'Write Judgment 2': { error: { status: 503, message: 'upstream error' } },
    'Shared Library': slParam,
  }, [{}]);
  assert.strictEqual(outE[0].json.count, 2, 'Must skip slot 0 (already written by Write Judgment 1)');
  assert.deepStrictEqual(outE[0].json.seats, ['minimax4', 'grok']);
  assert.deepStrictEqual(outE[0].json.skipped_written, ['qwen4max']);
  assert.strictEqual(JSON.parse(outE[0].json.bodies[0]).payload.drv_uncured, 0);
  assert.strictEqual(JSON.parse(outE[0].json.bodies[1]).payload.drv_uncured, 2);

  // Case F: Raise If Incomplete still throws fail-closed even when partial judgments are saved
  const raiseCode = getNode(candWf, 'Raise If Incomplete').parameters.jsCode;
  assert.throws(() => runCodeNode(raiseCode, {
    'Panel Failure Note': { failed_node: 'Panel Check', failed_msg: '2 panel seats failed' },
    'Init Seats': { run_token: 'ODV1-45020-3jbzlxs3' },
  }, [{}]), /panel stage failed/);

  return 'Case A 45020 saves qwen4max (NO VERDICT), B saves 2 on Reserve fail, C dry=0 writes, D all-fail safe, E skips WJ1, F throws';
});

test('06 WIF-3 RC_CAP = 49 exact boundary test (49 pass, 50 capped at 49)', () => {
  const igCode = getNode(candWf, 'Init with Guards').parameters.jsCode;
  const m = igCode.match(/const RC_CAP=(\d+);/);
  assert(m && Number(m[1]) === 49, 'Expected RC_CAP === 49');
  const cap = Number(m[1]);
  // Execute the actual slicing/cap pattern matching lines 18-20 of Init with Guards
  const capStart = igCode.indexOf('const RC_CAP=');
  const capEnd = igCode.indexOf('const rcLinked=');
  assert(capStart >= 0 && capEnd > capStart);
  const rcSnippet = igCode.slice(capStart, capEnd);
  const testCap = (nRows) => {
    const rows = Array.from({ length: nRows }, (_, i) => ({ status: 'held', id: 100 + i, conclusion_number: 100 + i, conclusion_text: 'row ' + i, sight_number: i < 19 ? i + 1 : null }));
    return JSON.parse(JSON.stringify(vm.runInNewContext(
      `const rcRaw = rows; const rcLab = x => x.sight_number != null ? 'S-' + x.sight_number : '#' + x.conclusion_number;\n` +
      rcSnippet + `\n({ rc_len: rc.length, raw_len: rc_raw_count });`,
      { rows, Set }
    )));
  };
  assert.deepStrictEqual(testCap(48), { rc_len: 48, raw_len: 48 });
  assert.deepStrictEqual(testCap(49), { rc_len: 49, raw_len: 49 });
  assert.deepStrictEqual(testCap(50), { rc_len: 49, raw_len: 50 });
  return 'RC_CAP=49 verified: 49->49, 50->49 (raw=50)';
});

test('07 WIF-4 BUG-45020-3 C2B Extract + Build Save Body L267 pkgPIN telemetry', () => {
  const c2bStub = getNode(candWf, 'C2B Extract').parameters.jsCode;
  assert.strictEqual(c2bStub.includes('pin_check'), true, 'C2B Extract must carry pin_check');

  // Execute Build Save Body L267 loop verbatim from candidate
  const bsbCode = getNode(candWf, 'Build Save Body').parameters.jsCode;
  const l267 = bsbCode.split('\n').find(l => l.includes('AUDIT v47: ROUND RE-CALL'));
  assert(l267 && l267.includes('__pin45020'), 'Build Save Body L267 missing __pin45020');

  const evalBsbRecall = (__BARB, dollarMap) => vm.runInNewContext(
    `const FF=[];\n${l267}\nFF;`,
    { __BARB, $: makeDollar(dollarMap), Array }
  );

  // Case A: DR2 pkgPIN resend (hits=0, layers=0, pin_check=1) carried via b.pin_check
  const ffA = evalBsbRecall([{ applies: true, resent: true, round: 'DR2', seat: 'openai/gpt', side: 'CHALLENGER', kept: 'second', why: 'the replacement round', first: { hits: [] }, layers: { first: { items: [] } }, void: [], pin_check: [{ round: 'DR2' }] }], {});
  assert.strictEqual(ffA.length, 1);
  assert.strictEqual(ffA[0].includes('0 barred sentence(s); 0 layer point(s); 1 PROVEN IN round(s) that do not name the verse (pkgPIN); KEPT: second round'), true, 'Got: ' + ffA[0]);

  // Case B: DR2 fallback reading C2B Build.first().json.pin_check when b.pin_check absent
  const ffB = evalBsbRecall([{ applies: true, resent: true, round: 'DR2', seat: 'openai/gpt', side: 'CHALLENGER', kept: 'second', why: 'pin fallback', first: { hits: [] }, layers: { first: { items: [] } }, void: [] }], { 'C2B Build': { pin_check: [{ a: 1 }, { b: 2 }] } });
  assert.strictEqual(ffB[0].includes('2 PROVEN IN round(s) that do not name the verse (pkgPIN)'), true);

  // Case C: DR2 with 0 pin_check (negative control - must not emit pkgPIN)
  const ffC = evalBsbRecall([{ applies: true, resent: true, round: 'DR2', seat: 'openai/gpt', side: 'CHALLENGER', kept: 'second', why: 'bar only', first: { hits: [{}] }, layers: { first: { items: [] } }, void: [], pin_check: [] }], {});
  assert.strictEqual(ffC[0].includes('pkgPIN'), false);

  // Case D: CR4 with press_open=2 (must keep CR4 press_open text untouched, zero pkgPIN)
  const ffD = evalBsbRecall([{ applies: true, resent: true, round: 'CR4', seat: 'gemini/neon', side: 'DEFENDER', kept: 'second', why: 'close', first: { hits: [] }, layers: { first: { items: [] } }, void: [] }], { 'D4B Build': { press_open: ['Luke 1:34', 'Luke 1:35'] } });
  assert.strictEqual(ffD[0].includes('2 pressed verse(s) with no ANSWER line'), true);
  assert.strictEqual(ffD[0].includes('pkgPIN'), false);

  return 'C2B Extract & BSB L267 emit exact pkgPIN count on DR2 only; CR4 press_open untouched';
});

test('08 W4 once-per-round anti-bloat rule & LAY/PLY validation on Run 45020 (live [L2] preserved)', () => {
  // Run Init with Guards with mock inputs for both Oracle and Standard, Defender and Challenger
  const igCode = getNode(candWf, 'Init with Guards').parameters.jsCode;
  const slParam = { params: { jsCode: getNode(candWf, 'Shared Library').parameters.jsCode } };
  const runPrompts = (defProf, chalProf) => runCodeNode(igCode, {
    'Init Seats': { run_token: 'T', topic: 'Test topic', dpos: 'YES', cpos: 'NO', defender: { profile: defProf }, challenger: { profile: chalProf } },
    'Resolve Seats': { gt: 'DRIFT GUARD\n', tt: '', gl: '', dl: {} },
    'Retrieve Held Conclusions': [],
    'Shared Library': slParam,
  }, [{}])[0].json;

  const pOraStd = runPrompts('oracle', 'standard');
  const pStdOra = runPrompts('standard', 'oracle');
  for (const [label, prof, sys] of [
    ['oracle_def', 'oracle', pOraStd.dsys],
    ['std_chal', 'standard', pOraStd.csys],
    ['std_def', 'standard', pStdOra.dsys],
    ['oracle_chal', 'oracle', pStdOra.csys],
  ]) {
    assert.strictEqual(sys.includes('quote the lexicon gloss whole'), false, label + ' must not contain reverted [L2] whole-gloss edit');
    assert.strictEqual(sys.includes('A Hebrew or Greek word [L2] counts only as the word that stands behind a KJV verse the same block quotes, and it never replaces the KJV\'s English.'), true, label + ' missing live TEXTAUTH [L2] line');
    if (prof === 'oracle') {
      assert.strictEqual(sys.includes('[L2] FIDELITY. An [L2] meaning is the lexicon gloss as served, in its own words, or a shortened run of them marked with "...".'), true, label + ' missing live [L2] FIDELITY text');
      assert.strictEqual(sys.includes('quote each distinct verse you rely on whole in the KJV ONCE per round'), true, label + ' missing Oracle W4 once-per-round rule');
    }
  }
  assert.strictEqual(pOraStd.dsys.includes('do not re-paste the whole verse -- cite it by book, chapter, and verse, or quote only an exact, unedited operative KJV phrase'), true);

  // Run Run 45020 LAY + PLY check under W4 operative-phrase policy vs naive quoted-above
  const slCode = getNode(candWf, 'Shared Library').parameters.jsCode;
  const parts = C.splitLib(slCode);
  const fake$ = n => n === 'Shared Library' ? { params: { jsCode: slCode } } : (n === 'Init Seats' ? { isExecuted: true, first: () => ({ json: { run_token: 'ODV1-45020-3jbzlxs3', defender: { profile: 'oracle' } } }) } : { isExecuted: false, first: () => ({ json: {} }), all: () => [] });
  const runIso = (code, ret) => vm.runInNewContext(code + '\n' + ret, { $: fake$, $execution: { id: 'sim', customData: { set: () => {} } }, Set, Map, RegExp, Array, Object, String, Number, Boolean, Math, JSON, Date, Error });
  const LAY = runIso(C.rebuild(parts.lines, parts.map.LAY), 'LAY');
  const PLY = runIso(C.rebuild(parts.lines, parts.map['PRESS LAYERS']), 'PLY');
  const row = JSON.parse(fs.readFileSync(path.join(RUN_45020, 'debate_results_row.json'), 'utf8'));
  const opp3 = [row.engine_r1, row.engine_r2, row.challenger_r3];

  const dedup = (txt, keepOperative) => {
    const seen = new Set();
    return String(txt || '').split('\n').map(l => l.replace(/((?:[1-3]\s)?[A-Z][a-z]+\.?\s\d{1,3}:\d{1,3}(?:\s?[-–]\s?\d{1,3})?)([\s:*_,]*)["“]([^"”\n]{20,})["”]/g, (m, ref, sep, q) => {
      const k = ref.replace(/\s+/g, ' ').trim();
      if (!seen.has(k)) { seen.add(k); return m; }
      if (keepOperative && /^\s*(?:[-*•]\s+)?\[L[13]\]/i.test(l)) {
        return ref + sep + '"' + q.split(/\s+/).slice(0, 4).join(' ') + '"';
      }
      return ref + ', quoted above';
    })).join('\n');
  };

  // Naive everywhere regresses PLY V/S/X
  const naiveCr3 = PLY.check([row.engine_r1, row.engine_r2], dedup(row.engine_r3, false), { DR1: row.engine_r1, DR2: row.engine_r2 });
  assert(naiveCr3.items.some(x => x.lacks.includes('V')), 'Control: naive quoted-above must trigger PLY V lack');

  // Operative-phrase policy: zero LAY items across CR1..CR4 and zero new PLY V/S/X lacks
  let savedChars = 0;
  for (const [nm, txt] of [['CR1', row.claude_r1], ['CR2', row.claude_r2], ['CR3', row.engine_r3], ['CR4', row.defender_r4]]) {
    const d = dedup(txt, true);
    savedChars += txt.length - d.length;
    const layRes = LAY.check(d, [], { oracle: true });
    assert.strictEqual(layRes.items.length, 0, nm + ' LAY regression');
  }
  const origCr3 = PLY.check([row.engine_r1, row.engine_r2], row.engine_r3, { DR1: row.engine_r1, DR2: row.engine_r2 });
  const optCr3 = PLY.check([row.engine_r1, row.engine_r2], dedup(row.engine_r3, true), { DR1: row.engine_r1, DR2: row.engine_r2 });
  const countLack = (res, ch) => res.items.filter(x => x.lacks.includes(ch)).length;
  for (const ch of ['V', 'S', 'X']) assert.strictEqual(countLack(optCr3, ch), countLack(origCr3, ch), 'CR3 PLY regression on ' + ch);

  const origCr4 = PLY.check(opp3, row.defender_r4, { DR1: row.engine_r1, DR2: row.engine_r2, DR3: row.challenger_r3 });
  const optCr4 = PLY.check(opp3, dedup(row.defender_r4, true), { DR1: row.engine_r1, DR2: row.engine_r2, DR3: row.challenger_r3 });
  for (const ch of ['V', 'S', 'X']) assert.strictEqual(countLack(optCr4, ch), countLack(origCr4, ch), 'CR4 PLY regression on ' + ch);

  return `Oracle W4 once-per-round active + [L2] unchanged vs live, Run 45020 saved=${savedChars} chars, 0 LAY/PLY regressions`;
});

test('09 Format Markdown PF+Partial Judgment rendering & Clean Isolated Rebuild parity', () => {
  const row = JSON.parse(fs.readFileSync(path.join(RUN_45020, 'debate_results_row.json'), 'utf8'));
  const ppj = JSON.parse(fs.readFileSync(path.join(RUN_45020, 'ppj_replies.json'), 'utf8'));
  const qwenReply = JSON.parse(ppj.find(x => x.seat === 'qwen4max').response_text);
  const slParam = { params: { jsCode: getNode(candWf, 'Shared Library').parameters.jsCode } };
  const collectOut = runCodeNode(getNode(candWf, 'Partial Judgments Collect').parameters.jsCode, {
    'Init Seats': { run_token: row.run_token, dry: false },
    'Check Save': { debate_id: row.id },
    'Panel Build': { debate_id: row.id, judges: [{ seat: 'qwen4max', api_model: 'qwen/qwen4-max' }, { seat: 'minimax4', api_model: 'minimax/minimax-m4' }, { seat: 'grok', api_model: 'x-ai/grok-4.7' }] },
    'Panel Judge 1 openrouter': qwenReply,
    'Panel Judge 2 openrouter': { error: 'timeout' },
    'Panel Judge 3 openrouter': { error: 'timeout' },
    'Shared Library': slParam,
  }, [{ json: { panel_failed: true } }]);
  const savedRow = JSON.parse(collectOut[0].json.bodies[0]).payload;
  assert.strictEqual(savedRow.drv_uncured, null, 'Partial judgment row passed to Format Markdown must carry drv_uncured: null');
  const fmOut = runCodeNode(getNode(candWf, 'Format Markdown').parameters.jsCode, {
    'Get Row': { ...row, outcome: null, panel_verdict: null, framework_verdict: null },
    'Get Judgments': [savedRow],
    'Get Verse': { book: 'Isaiah', chapter: 28, verse: 10, text: 'For precept must be upon precept...' },
    'Get Guards': [],
    'Panel Failure Note': { failed_node: 'Panel Check', failed_msg: '2 panel seats failed: minimax4, grok' },
    'Panel Build': { debate_id: row.id, judges: [{ seat: 'qwen4max', api_model: 'qwen/qwen4-max' }, { seat: 'minimax4', api_model: 'minimax/minimax-m4' }, { seat: 'grok', api_model: 'x-ai/grok-4.7' }] },
    'Init Seats': { run_token: row.run_token, defender: { engine: row.defender_engine, profile: row.defender_profile }, challenger: { engine: row.challenger_engine, profile: row.challenger_profile } },
    'Shared Library': slParam,
  }, [{}]);
  const md = fmOut[0].json.md;
  assert.strictEqual(md.includes('RUN INCOMPLETE: the panel stage failed.'), true);
  assert.strictEqual(md.includes('UNGRADED** (the panel did not finish)'), true);
  assert.strictEqual(md.includes('## Panel judge 1: Qwen4 Max'), true);
  assert.strictEqual(md.includes('*Debate incomplete: the panel stage failed'), true);

  // Clean isolated --out-dir rebuild parity check
  const { execFileSync } = require('child_process');
  const tmpDir = path.join(ROOT, 'scratch_tmp', 'rev40_clean_verify_' + process.pid);
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'build_rev40_main.js'), '--out-dir', tmpDir], { cwd: ROOT, stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
    for (const f of ['wf_main_rev40.json', 'ops_rev40_main.json', 'revert_rev40_main.json']) {
      assert.strictEqual(
        fs.readFileSync(path.join(tmpDir, f), 'utf8'),
        fs.readFileSync(path.join(__dirname, f), 'utf8'),
        'Clean rebuild mismatch on ' + f
      );
    }
    const mTmp = JSON.parse(fs.readFileSync(path.join(tmpDir, 'manifest.json'), 'utf8'));
    const mCand = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
    assert.strictEqual(mTmp.candidate.sha256, mCand.candidate.sha256);
    assert.strictEqual(mTmp.artifacts.ops.sha256, mCand.artifacts.ops.sha256);
    assert.strictEqual(mTmp.artifacts.revert.sha256, mCand.artifacts.revert.sha256);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  return 'Format Markdown renders UNGRADED + partial qwen4max row; 4/4 clean rebuild artifacts byte-identical';
});

assert.strictEqual(passed, 9);
console.log(`\nALL ${passed}/9 VERIFICATION TESTS PASSED (0 skipped, 0 relaxed assertions).`);
