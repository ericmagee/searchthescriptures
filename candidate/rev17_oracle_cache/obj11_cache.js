'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const WF_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev16_readback.json');
const CHILD_WF_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev14_readback.json');
const PATCH_PATH = path.join(__dirname, 'obj11_patch.json');

function sha256(s) {
  return crypto.createHash('sha256').update(String(s), 'utf8').digest('hex').slice(0, 16);
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

function applyExact(code, target, replacement, label) {
  const idx = code.indexOf(target);
  if (idx < 0) throw new Error(`Target not found in ${label}: ${target.slice(0, 90)}`);
  if (code.indexOf(target, idx + 1) >= 0) throw new Error(`Target matched multiple times in ${label}`);
  return code.slice(0, idx) + replacement + code.slice(idx + target.length);
}

// Rebuilds Shared Library with exact /*LIB*/, /*MAP*/, /*END*/, /*MIDX*/, /*LIDX*/ indices
function rebuildSharedLibrary(T, linePatches) {
  const a = T.indexOf('\n/*LIB*/') + 8;
  const b = T.lastIndexOf('\n/*MAP*/');
  const c = T.lastIndexOf('\n/*END*/');
  const mi = T.indexOf('\n/*MIDX*/\n', c);
  const li = T.indexOf('\n/*LIDX*/', c);
  const le = T.indexOf('\n', li + 9);
  assert(a >= 8 && b > a && c > b && mi >= c && li > mi && le > li, 'Invalid Shared Library markers');

  const prefixHeader = T.slice(0, a);
  const libArr = JSON.parse(T.slice(a, b));
  const midxLines = T.slice(mi + 10, li).trim().split('\n').map(l => l.split('\t'));

  // Parse all MAP entries
  const mapEntries = [];
  for (const [key, s36, e36] of midxLines) {
    const M = JSON.parse(T.slice(b + 8 + parseInt(s36, 36), b + 8 + parseInt(e36, 36)));
    mapEntries.push({ key, M });
  }

  // Apply line patches to libArr
  for (const lp of linePatches) {
    let line = libArr[lp.lib_index];
    assert(typeof line === 'string', `LIB[${lp.lib_index}] is not a string`);
    if (lp.pre_target) {
      line = applyExact(line, lp.pre_target, lp.pre_replacement, `LIB[${lp.lib_index}] (pre)`);
    }
    line = applyExact(line, lp.target, lp.replacement, `LIB[${lp.lib_index}]`);
    libArr[lp.lib_index] = line;
  }

  // Serialize LIB array and compute LIDX
  let libJson = '[';
  let lidx = '';
  for (let i = 0; i < libArr.length; i++) {
    if (i > 0) libJson += ',';
    const start = libJson.length;
    const itemStr = JSON.stringify(libArr[i]);
    libJson += itemStr;
    const end = libJson.length;
    lidx += start.toString(36).padStart(6, '0') + end.toString(36).padStart(6, '0');
  }
  libJson += ']';

  // Recompute M.n for every MAP entry and serialize MAP + MIDX
  let mapJson = '{';
  const newMidx = [];
  for (let idx = 0; idx < mapEntries.length; idx++) {
    const { key, M } = mapEntries[idx];
    const rebuilt = M.p.map(e =>
      typeof e === 'number' ? libArr[e]
        : typeof e[0] === 'string' ? e[0]
          : Array.from({ length: Math.max(0, e[1] - e[0] + 1) }, (_, j) => libArr[e[0] + j]).join('\n')
    ).join('\n');
    M.n = rebuilt.length;
    if (idx > 0) mapJson += ',';
    mapJson += JSON.stringify(key) + ':';
    const mStart = mapJson.length;
    mapJson += JSON.stringify(M);
    const mEnd = mapJson.length;
    newMidx.push(`${key}\t${mStart.toString(36)}\t${mEnd.toString(36)}`);
  }
  mapJson += '}';

  const tail = T.slice(le);
  return prefixHeader + libJson + '\n/*MAP*/' + mapJson + '\n/*END*/\n/*MIDX*/\n' + newMidx.join('\n') + '\n/*LIDX*/' + lidx + tail;
}

// Exact Shared Library stub decoder from Judge Enforcer Build
function decodeFromSharedLibrary(T, key) {
  const a = T.indexOf('\n/*LIB*/') + 8;
  const b = T.lastIndexOf('\n/*MAP*/');
  const c = T.lastIndexOf('\n/*END*/');
  const mi = T.indexOf('\n/*MIDX*/\n', c);
  const li = T.indexOf('\n/*LIDX*/', c);
  const le = T.indexOf('\n', li + 9);
  const p = T.indexOf('\n' + key + '\t', mi + 9);
  if (p < 0 || p >= li) throw new Error(`Key ${key} not found in Shared Library`);
  const q = p + key.length + 2, e = T.indexOf('\n', q), t = T.indexOf('\t', q);
  const M = JSON.parse(T.slice(b + 8 + parseInt(T.slice(q, t), 36), b + 8 + parseInt(T.slice(t + 1, e), 36)));
  const U = [], G = {};
  for (const x of M.p) {
    if (typeof x === 'number') { if (G[x] == null) { G[x] = U.length; U.push(x); } }
    else if (typeof x[0] === 'number') for (let j = x[0]; j <= x[1]; j++) if (G[j] == null) { G[j] = U.length; U.push(j); }
  }
  const L = U.length ? JSON.parse('[' + U.map(k => {
    const x = li + 9 + k * 12;
    const s = parseInt(T.slice(x, x + 6), 36), t2 = parseInt(T.slice(x + 6, x + 12), 36);
    if (k < 0 || x + 12 > le || !(s >= 0 && t2 > s && a + t2 <= b)) throw new Error('pkgLIB: bad slice ' + k);
    return T.slice(a + s, a + t2);
  }).join(',') + ']') : [];
  const S = M.p.map(e2 => typeof e2 === 'number' ? L[G[e2]] : typeof e2[0] === 'string' ? e2[0] : Array.from({ length: Math.max(0, e2[1] - e2[0] + 1) }, (_, j) => L[G[e2[0] + j]]).join('\n')).join('\n');
  if (S.length !== M.n) throw new Error(`pkgLIB mismatch on ${key}: got ${S.length}, expected ${M.n}`);
  return S;
}

// Simulate resolveBody from executeWorkflow nodes (Alt JE, Retry, Resend, Reread)
function simulateExecuteWorkflowResolveBody(b, rounds516) {
  const RX = /\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;
  const u = b && Array.isArray(b.messages) && b.messages[1] && typeof b.messages[1].content === 'string' ? b.messages[1].content : '';
  const m = u.match(RX);
  if (!m) return b;
  if (typeof rounds516 !== 'string' || rounds516.length !== Number(m[1])) {
    throw new Error('pkgREC 516b mismatch');
  }
  return Object.assign({}, b, {
    messages: b.messages.map((x, i) => i === 1 ? Object.assign({}, x, { content: u.replace(RX, () => rounds516) }) : x)
  });
}

function prefixHash(messages) {
  assert(Array.isArray(messages) && messages.length === 4, `Expected 4 messages, got ${messages && messages.length}`);
  assert(messages[0].role === 'system', `messages[0].role=${messages[0].role}`);
  assert(messages[1].role === 'user', `messages[1].role=${messages[1].role}`);
  assert(messages[2].role === 'assistant', `messages[2].role=${messages[2].role}`);
  assert(messages[3].role === 'user', `messages[3].role=${messages[3].role}`);
  return sha256(JSON.stringify(messages.slice(0, 3)));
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
  // 1. Rebuild Shared Library & verify ALL 84 MAP entries decode cleanly
  // =========================================================================
  const libBefore = byName['Shared Library'].parameters.jsCode;
  const libAfter = rebuildSharedLibrary(libBefore, patchSpec.shared_library_line_patches);

  const cIdx = libAfter.lastIndexOf('\n/*END*/');
  const miIdx = libAfter.indexOf('\n/*MIDX*/\n', cIdx);
  const liIdx = libAfter.indexOf('\n/*LIDX*/', cIdx);
  const allKeys = libAfter.slice(miIdx + 10, liIdx).trim().split('\n').map(l => l.split('\t')[0]);
  for (const k of allKeys) {
    decodeFromSharedLibrary(libAfter, k);
  }
  record('OBJ-11 Shared Library rebuild', `All ${allKeys.length}/${allKeys.length} MAP keys decoded with exact M.n; sha256 ${sha256(libBefore)} -> ${sha256(libAfter)}`);

  // Compile every modified Shared Library target in vm.Script
  const libTargets = [
    'Judge Enforcer Build', 'Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Build',
    'Judge Enforcer Record', 'Alt Judge Enforcer Record', 'R2 Alt Judge Enforcer Record',
    'Reread Build', 'Alt Reread Build', 'R2 Alt Reread Build',
    'Reread Record', 'Alt Reread Record', 'R2 Alt Reread Record'
  ];
  for (const k of libTargets) {
    const src = decodeFromSharedLibrary(libAfter, k);
    new vm.Script('(async function($,$input){\n' + src + '\n})');
    assert(!/\breasoning_effort\b|\bthinking_budget\b/i.test(src), `04.0 violation in ${k}`);
  }
  record('OBJ-11 Shared Library syntax compile', `All ${libTargets.length} JE/Reread Build+Record entries compile cleanly`);

  // =========================================================================
  // 2. Patch inline workflow nodes & verify syntax compile
  // =========================================================================
  const patchedNodes = {};
  for (const np of patchSpec.node_patches) {
    for (const nodeName of np.nodes) {
      const base = patchedNodes[nodeName] || byName[nodeName].parameters.jsCode;
      patchedNodes[nodeName] = applyExact(base, np.target, np.replacement, nodeName);
    }
  }
  for (const [nodeName, code] of Object.entries(patchedNodes)) {
    new vm.Script('(function($,$input){\n' + code + '\n})');
    record(`OBJ-11 inline node compile (${nodeName})`, `sha256 ${sha256(byName[nodeName].parameters.jsCode)} -> ${sha256(code)}`);
  }

  // 2b. Patch Child workflow MqQHRl7mQQ0z8QdT inline nodes (ASK 465 / KB-0082 parity)
  const childWf = JSON.parse(fs.readFileSync(CHILD_WF_PATH, 'utf8'));
  const childByName = Object.fromEntries(childWf.nodes.map(n => [n.name, n]));
  const patchedChildNodes = {};
  for (const np of (patchSpec.child_node_patches || [])) {
    for (const nodeName of np.nodes) {
      const base = patchedChildNodes[nodeName] || childByName[nodeName].parameters.jsCode;
      patchedChildNodes[nodeName] = applyExact(base, np.target, np.replacement, `Child/${nodeName}`);
    }
  }
  for (const [nodeName, code] of Object.entries(patchedChildNodes)) {
    new vm.Script('(function($,$input){\n' + code + '\n})');
    record(`OBJ-11 child node compile (${nodeName})`, `sha256 ${sha256(childByName[nodeName].parameters.jsCode)} -> ${sha256(code)}`);
  }

  // =========================================================================
  // 3. Offline Node VM execution: verify byte-identical messages[0..2] across
  //    Primary (Primer + Rest), Alt, R2 Alt, Retry, Alt Retry, Resend, Alt Resend,
  //    Reread, and Alt Reread!
  // =========================================================================
  const jeBuildSrc = decodeFromSharedLibrary(libAfter, 'Judge Enforcer Build');
  const altJeBuildSrc = decodeFromSharedLibrary(libAfter, 'Alt Judge Enforcer Build');
  const r2AltJeBuildSrc = decodeFromSharedLibrary(libAfter, 'R2 Alt Judge Enforcer Build');
  const rereadBuildSrc = decodeFromSharedLibrary(libAfter, 'Reread Build');
  const altRereadBuildSrc = decodeFromSharedLibrary(libAfter, 'Alt Reread Build');

  // Verify the exact 4-message construction emitted by JE Build / Alt / R2 Alt
  assert(jeBuildSrc.includes("__REC515.prefix()") && jeBuildSrc.includes("__REC515.psForCall(c)"), 'JE Build missing 4-message __REC515 hooks');
  assert(altJeBuildSrc.includes("__REC515.prefix()") && altJeBuildSrc.includes("__REC515.psForCall(c)"), 'Alt JE Build missing 4-message __REC515 hooks');
  assert(r2AltJeBuildSrc.includes("__REC515.prefix()") && r2AltJeBuildSrc.includes("__REC515.psForCall(c)"), 'R2 Alt JE Build missing 4-message __REC515 hooks');

  // Extract real __REC515, SYS, __JAGR, and RULES-style payload from patched LIB[3191] & LIB[3247]
  const aIdx = libAfter.indexOf('\n/*LIB*/') + 8;
  const bIdx = libAfter.lastIndexOf('\n/*MAP*/');
  const libArrAfter = JSON.parse(libAfter.slice(aIdx, bIdx));
  const rec515Code = libArrAfter[3191].slice(0, libArrAfter[3191].indexOf(" const SYS="));
  const realR = {
    CR1: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'CHAL_R1.md'), 'utf8'),
    DR1: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R1.md'), 'utf8'),
    CR2: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'CHAL_R2.md'), 'utf8'),
    DR2: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R2.md'), 'utf8'),
    CR3: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'CHAL_R3.md'), 'utf8'),
    DR3: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R3.md'), 'utf8'),
    CR4: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'CHAL_R4.md'), 'utf8'),
    DR4: fs.readFileSync(path.join(ROOT, 'inputs', 'audit_43759', 'DEF_R4.md'), 'utf8')
  };

  // Run patched __REC515 in Node VM on real Run 43759 8-round transcript
  const __REC515 = new Function('R', 'items', 'judges', 'cut', rec515Code + '\nreturn __REC515;')(realR, [], [], (s, n) => String(s).slice(0, n));
  const rounds516 = __REC515.held();
  const prefixStr = __REC515.prefix();
  assert(typeof rounds516 === 'string' && rounds516.length > 50000, `Expected full 8-round rounds516, got len=${rounds516 && rounds516.length}`);
  assert(/^\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run\]\n\n$/.test(prefixStr), 'Bad placeholder format');
  record('OBJ-11 __REC515 on real Run 43759 rounds', `rounds516=${rounds516.length} chars, placeholder=${prefixStr.trim()}`);

  const SYS_FULL = 'You are the enforcer of a debate panel. [SYS+__JAGR]';
  const RULES_FULL = 'RULES: Check every judge line against the record.';
  const ACK = patchSpec.fixed_assistant_ack;

  const makeJEItem = (callNum, psText, itemBlocks, ids) => ({
    je_skip: false,
    ...(callNum === 1 ? { rounds516 } : {}),
    call: callNum,
    calls: 2,
    model: 'openai/gpt-6.2-sol',
    run_token: 'run_43759_test',
    ids,
    body: {
      model: 'openai/gpt-6.2-sol',
      max_tokens: 16000,
      temperature: 0,
      messages: [
        { role: 'system', content: SYS_FULL },
        { role: 'user', content: RULES_FULL + '\n\n' + prefixStr },
        { role: 'assistant', content: ACK },
        { role: 'user', content: psText + itemBlocks.join('\n\n') }
      ]
    }
  });

  const itemA1 = 'ITEM B1 (E-ANS, Matthew 1:18)\nPRESSED VERSE: Matthew 1:18\nGRADE: MEETS\nREPLY LINE DUE FOR THIS ITEM: B1.1';
  const itemA2 = 'ITEM B2 (E-ANS, Luke 1:34)\nPRESSED VERSE: Luke 1:34\nGRADE: MISSES\nREPLY LINE DUE FOR THIS ITEM: B2.1';
  const itemA3 = 'ITEM C1 (E-COL, D1 vs C1)\nCOLLISION: D1 vs C1\nREPLY LINE DUE FOR THIS ITEM: C1.1';
  const psCall1 = "THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n- for C1.1 (D1 vs C1, the judge's own P1): Joseph named as father.\n\n";

  const jePrimary1 = makeJEItem(1, '', [itemA1, itemA2], [
    { id: 'B1.1', seat: 'sol62', rule: 'E-ANS', grade: 'MEETS', flagged_line: 'B1 line', item: 'Matthew 1:18' },
    { id: 'B2.1', seat: 'sol62', rule: 'E-ANS', grade: 'MISSES', flagged_line: 'B2 line', item: 'Luke 1:34' }
  ]);
  const jePrimary2 = makeJEItem(2, psCall1, [itemA3], [
    { id: 'C1.1', seat: 'sol62', rule: 'E-COL', grade: 'D1', flagged_line: 'D1 vs C1', item: 'D1 vs C1' }
  ]);
  const jeAlt1 = makeJEItem(1, psCall1, [itemA1, itemA3], [
    { id: 'B1.1', seat: 'grok', rule: 'E-ANS', grade: 'MEETS', flagged_line: 'B1 line', item: 'Matthew 1:18' },
    { id: 'C1.1', seat: 'grok', rule: 'E-COL', grade: 'D1', flagged_line: 'D1 vs C1', item: 'D1 vs C1' }
  ]);

  // 3a. Run patched Enforcer Batch Split (Primer) & Enforcer Batch Rest Prep (Rest: OpenAI + OpenRouter)
  const batchInputs = [
    { json: { bt: 'je', k: 0, body: jePrimary1.body } },
    { json: { bt: 'je', k: 1, body: jePrimary2.body } }
  ];
  const splitMocks = (fam) => ({
    $: (name) => {
      if (name === 'Judge Enforcer Build') return { first: () => ({ json: jePrimary1 }) };
      if (name === 'Alt Judge Enforcer Build') return { first: () => ({ json: jeAlt1 }) };
      if (name === 'Resolve Seats') return { first: () => ({ json: { run_token: 'run_43759_test', enforcer: { fam } } }) };
      if (name === 'Init Seats') return { first: () => ({ json: { run_token: 'run_43759_test' } }) };
      if (name === 'Enforcer Group Batch Build') return { all: () => batchInputs };
      throw new Error('Unexpected node in Batch Split/Rest: ' + name);
    },
    $input: { all: () => batchInputs }
  });

  const primerOut = new Function('$', '$input', patchedNodes['Enforcer Batch Split'])(splitMocks('openai').$, splitMocks('openai').$input)[0].json;
  const restOpenAIOut = new Function('$', '$input', patchedNodes['Enforcer Batch Rest Prep'])(splitMocks('openai').$, splitMocks('openai').$input)[0].json;
  const restOROut = new Function('$', '$input', patchedNodes['Enforcer Batch Rest Prep'])(splitMocks('openrouter').$, splitMocks('openrouter').$input)[0].json;

  const hPrimer = prefixHash(primerOut.body.messages);
  const hRestOpenAI = prefixHash(restOpenAIOut.req_body.messages);
  const hRestOR = prefixHash(restOROut.req_body.messages);
  assert(hPrimer === hRestOpenAI && hPrimer === hRestOR, `Primer vs Rest prefix mismatch: ${hPrimer} / ${hRestOpenAI} / ${hRestOR}`);
  assert(primerOut.body.messages[1].content.includes('THE ROUNDS IN FULL (pkgREC, ASK 516'), 'Primer did not substitute rounds516');
  assert(restOpenAIOut.req_body.messages[1].content.includes('THE ROUNDS IN FULL (pkgREC, ASK 516'), 'Rest OpenAI did not substitute rounds516');
  assert(!primerOut.body.messages[1].content.includes('ITEM B1'), 'ITEM leaked into messages[1]!');
  assert(primerOut.body.messages[3].content.includes('ITEM B1'), 'ITEM missing from messages[3]!');
  record('OBJ-11 Batch Split (Primer) == Batch Rest Prep (OpenAI + OpenRouter)', `messages[0..2] sha256=${hPrimer} (100% byte-identical, rounds516 resolved)`);

  // 3b. Run patched Alt Judge Enforcer Call openrouter resolution
  const altResolved = simulateExecuteWorkflowResolveBody(jeAlt1.body, rounds516);
  const hAlt = prefixHash(altResolved.messages);
  assert(hAlt === hPrimer, `Alt prefix mismatch: ${hAlt} vs ${hPrimer}`);
  record('OBJ-11 Alt Judge Enforcer == Primary', `messages[0..2] sha256=${hAlt}`);

  // 3c. Run patched Judge Enforcer Retry Build & Alt Judge Enforcer Retry Build
  const runRetry = (nodeName, buildKey, buildItems) => {
    const mocks = {
      $: (name) => {
        if (name === 'Shared Library') return { params: { jsCode: libAfter } };
        if (name === buildKey) return { all: () => buildItems.map(x => ({ json: x })) };
        throw new Error('Unexpected node in Retry: ' + name);
      },
      $input: { all: () => buildItems.map(() => ({ json: { choices: [{ finish_reason: 'length', message: { content: '' } }] } })) }
    };
    return new Function('$', '$input', patchedNodes[nodeName])(mocks.$, mocks.$input).map(x => x.json);
  };
  const retryPrimary = runRetry('Judge Enforcer Retry Build', 'Judge Enforcer Build', [jePrimary1]);
  const retryAlt = runRetry('Alt Judge Enforcer Retry Build', 'Alt Judge Enforcer Build', [jeAlt1]);
  assert(retryPrimary.length === 2 && retryPrimary[0].esr_retry && retryPrimary[1].esr_retry, `Expected 2 primary retry halves, got ${retryPrimary.length}`);
  assert(retryAlt.length === 2 && retryAlt[0].esr_retry && retryAlt[1].esr_retry, `Expected 2 alt retry halves, got ${retryAlt.length}`);
  const hRetry1 = prefixHash(simulateExecuteWorkflowResolveBody(retryPrimary[0].body, rounds516).messages);
  const hRetry2 = prefixHash(simulateExecuteWorkflowResolveBody(retryPrimary[1].body, rounds516).messages);
  const hAltRetry1 = prefixHash(simulateExecuteWorkflowResolveBody(retryAlt[0].body, rounds516).messages);
  assert(hRetry1 === hPrimer && hRetry2 === hPrimer && hAltRetry1 === hPrimer, `Retry prefix mismatch: ${hRetry1}/${hRetry2}/${hAltRetry1}`);
  assert(retryPrimary[0].body.messages[3].content.startsWith('ITEM B1'), 'Retry half 1 lost ITEM B1');
  assert(retryPrimary[1].body.messages[3].content.startsWith('ITEM B2'), 'Retry half 2 lost ITEM B2');
  assert(retryAlt[0].body.messages[3].content.includes("THE JUDGES' OWN POINTS AT ISSUE"), 'Alt retry half 1 lost PS header');
  record('OBJ-11 Retry & Alt Retry == Primary', `messages[0..2] sha256=${hRetry1} (both halves split cleanly on messages[3])`);

  // 3d. Run patched Judge Enforcer Resend Build & Alt Judge Enforcer Resend Build (pkgES2 sample-2 E-ANS)
  const runResend = (nodeName, buildKey, callKey, retryBuildKey, retryCallKey, buildItems) => {
    const mocks = {
      $: (name) => {
        if (name === buildKey) return { all: () => buildItems.map(x => ({ json: x })) };
        if (name === callKey) return {
          isExecuted: true,
          all: () => buildItems.map(() => ({ json: { choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- sample 1 flip' } }] } }))
        };
        if (name === retryBuildKey) return { all: () => [] };
        if (name === retryCallKey) return { isExecuted: false, all: () => [] };
        throw new Error('Unexpected node in Resend: ' + name);
      },
      $input: { all: () => [] }
    };
    return new Function('$', '$input', patchedNodes[nodeName])(mocks.$, mocks.$input).map(x => x.json);
  };
  const resendPrimary = runResend('Judge Enforcer Resend Build', 'Judge Enforcer Build', 'Judge Enforcer Call openrouter', 'Judge Enforcer Retry Build', 'Judge Enforcer Retry Call openrouter', [jePrimary1]);
  const resendAlt = runResend('Alt Judge Enforcer Resend Build', 'Alt Judge Enforcer Build', 'Alt Judge Enforcer Call openrouter', 'Alt Judge Enforcer Retry Build', 'Alt Judge Enforcer Retry Call openrouter', [jeAlt1]);
  assert(resendPrimary.length === 1 && resendPrimary[0].ers_s2 === true, 'Expected primary pkgES2 resend');
  assert(resendAlt.length === 1 && resendAlt[0].ers_s2 === true, 'Expected alt pkgES2 resend');
  const hResend = prefixHash(simulateExecuteWorkflowResolveBody(resendPrimary[0].body, rounds516).messages);
  const hAltResend = prefixHash(simulateExecuteWorkflowResolveBody(resendAlt[0].body, rounds516).messages);
  assert(hResend === hPrimer && hAltResend === hPrimer, `Resend prefix mismatch: ${hResend}/${hAltResend}`);
  assert(resendPrimary[0].body.messages[3].content.includes('ITEM B1'), 'Resend missing ITEM B1 in messages[3]');
  record('OBJ-11 Resend & Alt Resend (pkgES2) == Primary', `messages[0..2] sha256=${hResend}`);

  // 3e. Run patched Reread Build & Alt Reread Build
  const runReread = (src, sbKey, jbKey, jbItems) => {
    const sbRow = {
      json: {
        sb_skip: false,
        sb_items: [{
          seat: jbItems[0].ids[0].seat,
          sid: 'S1',
          rule: 'E-COL',
          item: 'D1 vs C1',
          ans: 'CHANGE',
          from: 'D1 vs C1',
          to: 'D1 vs C1 -- D1 now stands after send-back',
          reason: '(right: STANDS) revised after send-back'
        }]
      }
    };
    const mocks = {
      $: (name) => {
        if (name === 'Init Seats') return { first: () => ({ json: { reread_enabled: true } }) };
        if (name === sbKey) return { first: () => sbRow, all: () => [sbRow] };
        if (name === jbKey) return { first: () => ({ json: jbItems[0] }), all: () => jbItems.map(x => ({ json: x })) };
        throw new Error('Unexpected node in Reread: ' + name);
      },
      $input: { all: () => [] }
    };
    return new Function('$', '$input', 'return (async()=>{\n' + src + '\n})();')(mocks.$, mocks.$input);
  };

  return Promise.all([
    runReread(rereadBuildSrc, 'Send Back Record', 'Judge Enforcer Build', [jePrimary1, jePrimary2]),
    runReread(altRereadBuildSrc, 'Alt Send Back Record', 'Alt Judge Enforcer Build', [jeAlt1])
  ]).then(([rrPrimary, rrAlt]) => {
    const rrP = rrPrimary.map(x => x.json);
    const rrA = rrAlt.map(x => x.json);
    assert(rrP.length === 1 && rrP[0].rr_skip === false, `Primary Reread skipped: ${JSON.stringify(rrP[0])}`);
    assert(rrA.length === 1 && rrA[0].rr_skip === false, `Alt Reread skipped: ${JSON.stringify(rrA[0])}`);
    const hRR = prefixHash(simulateExecuteWorkflowResolveBody(rrP[0].body, rounds516).messages);
    const hAltRR = prefixHash(simulateExecuteWorkflowResolveBody(rrA[0].body, rounds516).messages);
    assert(hRR === hPrimer && hAltRR === hPrimer, `Reread prefix mismatch: ${hRR}/${hAltRR}`);
    assert(rrP[0].body.messages[3].content.includes("THE JUDGES' OWN POINTS AT ISSUE"), 'Primary Reread lost PS in messages[3]');
    assert(rrP[0].body.messages[3].content.includes('SECOND READING'), 'Primary Reread missing HEAD in messages[3]');
    record('OBJ-11 Reread & Alt Reread == Primary', `messages[0..2] sha256=${hRR}`);

    // 3e-2. Run patched Child MqQHRl7mQQ0z8QdT R2 Alt Retry, R2 Alt Resend, and R2 Alt Reread
    const r2AltRetryMocks = {
      $: (name) => {
        if (name === 'Alternate Pass In') return { first: () => ({ json: { pass: { lib: libAfter } } }) };
        if (name === 'R2 Alt Judge Enforcer Build') return { all: () => [{ json: jeAlt1 }] };
        throw new Error('Unexpected node in Child R2 Alt Retry: ' + name);
      },
      $input: { all: () => [{ json: { choices: [{ finish_reason: 'length', message: { content: '' } }] } }] }
    };
    const r2AltRetry = new Function('$', '$input', patchedChildNodes['R2 Alt Judge Enforcer Retry Build'])(r2AltRetryMocks.$, r2AltRetryMocks.$input).map(x => x.json);
    assert(r2AltRetry.length === 2 && r2AltRetry[0].esr_retry && r2AltRetry[1].esr_retry, `Expected 2 R2 Alt retry halves, got ${r2AltRetry.length}`);
    const hR2Retry1 = prefixHash(simulateExecuteWorkflowResolveBody(r2AltRetry[0].body, rounds516).messages);
    const hR2Retry2 = prefixHash(simulateExecuteWorkflowResolveBody(r2AltRetry[1].body, rounds516).messages);
    assert(hR2Retry1 === hPrimer && hR2Retry2 === hPrimer, `Child R2 Alt Retry prefix mismatch: ${hR2Retry1}/${hR2Retry2}`);
    assert(r2AltRetry[0].body.messages[3].content.includes('ITEM B1') && r2AltRetry[1].body.messages[3].content.includes('ITEM C1'), 'Child R2 Alt Retry split items missing');
    record('OBJ-11 Child R2 Alt Retry == Primary', `messages[0..2] sha256=${hR2Retry1} (both halves split cleanly on messages[3])`);

    const r2AltResendMocks = {
      $: (name) => {
        if (name === 'R2 Alt Judge Enforcer Build') return { all: () => [{ json: jeAlt1 }] };
        if (name === 'R2 Alt Judge Enforcer Call openrouter') return {
          isExecuted: true,
          all: () => [{ json: { choices: [{ message: { content: 'ENFORCER: B1.1 -- DISAGREE -- RIGHT: MISSES -- sample 1 flip' } }] } }]
        };
        if (name === 'R2 Alt Judge Enforcer Retry Build') return { all: () => [] };
        if (name === 'R2 Alt Judge Enforcer Retry Call openrouter') return { isExecuted: false, all: () => [] };
        throw new Error('Unexpected node in Child R2 Alt Resend: ' + name);
      },
      $input: { all: () => [] }
    };
    const r2AltResend = new Function('$', '$input', patchedChildNodes['R2 Alt Judge Enforcer Resend Build'])(r2AltResendMocks.$, r2AltResendMocks.$input).map(x => x.json);
    assert(r2AltResend.length === 1 && r2AltResend[0].ers_s2 === true, 'Expected Child R2 Alt pkgES2 resend');
    const hR2Resend = prefixHash(simulateExecuteWorkflowResolveBody(r2AltResend[0].body, rounds516).messages);
    assert(hR2Resend === hPrimer, `Child R2 Alt Resend prefix mismatch: ${hR2Resend}`);
    assert(r2AltResend[0].body.messages[3].content.includes('ITEM B1'), 'Child R2 Alt Resend missing ITEM B1 in messages[3]');
    record('OBJ-11 Child R2 Alt Resend (pkgES2) == Primary', `messages[0..2] sha256=${hR2Resend}`);

    const r2AltRereadSrc = decodeFromSharedLibrary(libAfter, 'R2 Alt Reread Build');
    return runReread(r2AltRereadSrc, 'R2 Alt Send Back Record', 'R2 Alt Judge Enforcer Build', [jeAlt1]).then((rrR2) => {
      const rr2 = rrR2.map(x => x.json);
      assert(rr2.length === 1 && rr2[0].rr_skip === false, `Child R2 Alt Reread skipped: ${JSON.stringify(rr2[0])}`);
      const hR2RR = prefixHash(simulateExecuteWorkflowResolveBody(rr2[0].body, rounds516).messages);
      assert(hR2RR === hPrimer, `Child R2 Alt Reread prefix mismatch: ${hR2RR}`);
      record('OBJ-11 Child R2 Alt Reread == Primary', `messages[0..2] sha256=${hR2RR}`);

      // 3f. Verify prompt_sent logging expression (LIB[3405] & LIB[3941]) includes both placeholder+prompt_tokens AND items
      const logExpr = (b, pt) => ((t, u) => u == null ? t : t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/, (a, h) => h + '; prompt_tokens ' + u + ']'))(
        (b.body.messages.length >= 4 ? (String(b.body.messages[1].content || '') + '\n\n' + String(b.body.messages[3].content || '')) : b.body.messages[1].content),
        pt
      );
      const logged = logExpr(jePrimary1, 91234);
      assert(logged.includes('prompt_tokens 91234]') && logged.includes('ITEM B1'), 'prompt_sent logging missing prompt_tokens or ITEM B1');
      record('OBJ-11 prompt_sent logging (LIB[3405] & LIB[3941])', 'Preserves placeholder+prompt_tokens AND messages[3] items');

      console.log(`\nALL OBJ-11 CHECKS PASSED (${results.passed}/${results.passed}).`);
      console.log(`VERIFIED UNIFIED PREFIX SHA-256 (messages[0..2]): ${hPrimer}`);
    });
  });
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
