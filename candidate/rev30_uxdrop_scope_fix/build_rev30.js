#!/usr/bin/env node
'use strict';
/**
 * Deterministic offline builder for Revision 30 (REV30-UXDROP-SCOPE-FIX, #871/#881).
 *
 * Root cause (BUG-44610-1):
 *   In Shared Library `LIB[1220]` (`cureVerdicts` inside `K-UNX`), `const __uxDropSz=...;
 *   const __uxRestOk=...;` was declared inside the block `if(x.rule==='K-UNX'&&x.a){...}`.
 *   The plain `K-UNX` (`!x.a`) branch at `LIB[1228]` calls `__uxDropSz(x.side)` and
 *   `__uxRestOk(x.side, cs[0].n)` whenever `CORRECTED COUNT > 0` and `< x.conc`, throwing
 *   `ReferenceError: __uxDropSz is not defined` across all 10 rebuilt cure/merge MAP
 *   entries (`Alternate Cure Normalize`, `Alternate Merge Seat`, `Cure Check`,
 *   `Cure Normalize`, `Panel Cure Check`, `Panel Cure Normalize 1..3`,
 *   `R2 Alternate Cure Normalize`, `R2 Alternate Merge Seat`).
 *
 * Fix:
 *   Hoist `const __uxDropSz=...;const __uxRestOk=...;` out of `LIB[1220]` to `LIB[1219]`
 *   immediately above `if(x.rule==='K-UNX'&&x.a){`, preserving exact line count (3953),
 *   MAP lengths (`delta_bytes = 0`), and all other 498 Main + 162 Child nodes byte-for-byte.
 *
 * Strictly offline: reads `live_snapshots/wf_main_rev29_readback.json` (`1f8f51b0`) and
 * `live_snapshots/wf_child_rev27_readback.json` (`5e17ecd9`). Zero live n8n or DB writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;
const libcore = require(path.join(ROOT, 'tools', 'libcore.js'));
const { repack } = require(path.join(ROOT, 'tools', 'repack_lib.js'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib.js'));
const { analyzeScope } = require(path.join(OUT_DIR, 'ast_scope_audit.js'));

const BASES = {
  main: {
    rel: 'live_snapshots/wf_main_rev29_readback.json',
    id: 'moMxiV4Irg1uRBZN',
    name: 'TRUTH - ORACLE_DEBATE_V1 (BB-4607)',
    expectedVidPrefix: '1f8f51b0',
    expectedMd5: 'ac298475ba3a7cebe65171649c7065fe',
  },
  child_ref: {
    rel: 'live_snapshots/wf_child_rev27_readback.json',
    id: 'MqQHRl7mQQ0z8QdT',
    name: 'Alternate Pass Call',
    expectedVidPrefix: '5e17ecd9',
    expectedMd5: '717b8670b45d14556dbb024ede83a48f',
  },
};

const EXPECTED_USERS = [
  'Alternate Cure Normalize',
  'Alternate Merge Seat',
  'Cure Check',
  'Cure Normalize',
  'Panel Cure Check',
  'Panel Cure Normalize 1',
  'Panel Cure Normalize 2',
  'Panel Cure Normalize 3',
  'R2 Alternate Cure Normalize',
  'R2 Alternate Merge Seat',
];

const SUBWORKFLOW_RELS = [
  'live_snapshots/wf_child_rev27_readback.json',
  'live_snapshots/wf_cure_rev28_readback.json',
  'live_snapshots/wf_early_alt_rev28_readback.json',
  'live_snapshots/wf_direct_rev28_readback.json',
  'live_snapshots/wf_ppj_rev28_readback.json',
];

function sha256(v) {
  return crypto.createHash('sha256').update(Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8')).digest('hex');
}
function sha256_16(v) {
  return sha256(v).slice(0, 16);
}
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}
function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map(n => [
    n.name,
    n.type !== undefined ? n.type : null,
    (n.parameters && n.parameters.jsCode !== undefined) ? n.parameters.jsCode : '',
  ]);
  nodes.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  const payload = pyJsonDumps({ connections: wf.connections || {}, nodes });
  return {
    md5: crypto.createHash('md5').update(payload, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(payload, 'utf8'),
  };
}
function checkGuardrails(text) {
  return {
    emDash: (text.match(/\u2014/g) || []).length,
    cr: (text.match(/\r/g) || []).length,
    r040: (text.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) || []).length,
    s3: (text.match(/\b(?:D|C)[1-4]\s*\/\s*(?:D|C)[1-4]\b/g) || []).length,
  };
}
function applyUpdateOps(wfObj, opsObj) {
  const next = JSON.parse(JSON.stringify(wfObj));
  for (const op of opsObj.operations) {
    assert.strictEqual(op.type, 'updateNode');
    const nd = next.nodes.find(n => n.name === op.nodeName && n.id === op.nodeId);
    assert(nd, 'Node not found for op: ' + op.nodeName);
    if (op.updates && op.updates.parameters) {
      for (const [k, v] of Object.entries(op.updates.parameters)) {
        nd.parameters[k] = v;
      }
    }
  }
  return next;
}

const baseMainFull = path.join(ROOT, BASES.main.rel);
const baseChildFull = path.join(ROOT, BASES.child_ref.rel);
assert(fs.existsSync(baseMainFull), 'Missing base snapshot: ' + BASES.main.rel);
assert(fs.existsSync(baseChildFull), 'Missing child snapshot: ' + BASES.child_ref.rel);

const baseMain = JSON.parse(fs.readFileSync(baseMainFull, 'utf8'));
assert.strictEqual(baseMain.id, BASES.main.id, 'main id mismatch');
assert(String(baseMain.versionId).startsWith(BASES.main.expectedVidPrefix), 'main versionId mismatch: ' + baseMain.versionId);
const baseMainCanon = canonMd5(baseMain);
assert.strictEqual(baseMainCanon.md5, BASES.main.expectedMd5, 'main canon_md5 mismatch: ' + baseMainCanon.md5);

const baseChild = JSON.parse(fs.readFileSync(baseChildFull, 'utf8'));
assert.strictEqual(baseChild.id, BASES.child_ref.id, 'child id mismatch');
assert(String(baseChild.versionId).startsWith(BASES.child_ref.expectedVidPrefix), 'child versionId mismatch');
const baseChildCanon = canonMd5(baseChild);
assert.strictEqual(baseChildCanon.md5, BASES.child_ref.expectedMd5, 'child canon_md5 mismatch');

const baseLibNode = baseMain.nodes.find(n => n.name === 'Shared Library');
assert(baseLibNode && baseLibNode.parameters && typeof baseLibNode.parameters.jsCode === 'string');
const baseParts = libcore.splitLib(baseLibNode.parameters.jsCode);
const baseLibSha16 = libcore.libSha16(baseParts.lines);
const baseMapSha16Engine = libcore.mapSha16(baseParts.map, 'engine');
assert.strictEqual(baseLibSha16, 'b05389ec95a7aa29', 'Unexpected base Shared Library sha16: ' + baseLibSha16);
assert.strictEqual(baseParts.lines.length, 3953, 'Unexpected Shared Library line count');
assert.deepStrictEqual(libcore.usersOfLine(baseParts.map, 1219), EXPECTED_USERS, 'Unexpected LIB[1219] users');
assert.deepStrictEqual(libcore.usersOfLine(baseParts.map, 1220), EXPECTED_USERS, 'Unexpected LIB[1220] users');
assert.deepStrictEqual(libcore.usersOfLine(baseParts.map, 1228), EXPECTED_USERS, 'Unexpected LIB[1228] users');

const UX_DECL =
  "const __uxDropSz=sd=>Math.max(1,new Set((items||[]).filter(y=>y&&y.side===sd&&y.rule==='K-UNX'&&y.premise!=null).map(y=>+y.premise)).size);" +
  "const __uxRestOk=(sd,n)=>{const lab=sd==='CHALLENGER'?'CHALLENGER CONCEDED LINKS':'CONCEDED LINKS';return o.restated.some(r=>{if(r.link!==lab)return false;const tx=String(r.text||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'');const hm=tx.match(/^\\s*(\\d+)\\b/);if(hm&&+hm[1]!==n)return false;let c=0;const t=tx.replace(/^\\s*\\d+\\s*(?:--|\\u2014|\\u2013|-|:)?\\s*/,'').replace(/\\([^()]*\\)/g,' ').replace(/\"[^\"\\n]*\"|\\u201c[^\\u201d\\n]*\\u201d/g,' ');for(const cl of t.split(/;|\\.(?=\\s|$)|,\\s*(?=(?:and|but|while|whereas)\\s+premises?\\s+\\d)/i)){if(!/\\b(?:UNEXHIBITED|CONCEDED|COUNTED)\\b/i.test(cl)||/\\b(?:not|never)\\s+(?:counted|unexhibited|conceded)\\b|\\buncounted\\b/i.test(cl))continue;const ps=(cl.match(/\\bpremises?\\s+\\d+(?:\\s*(?:,|and|&)\\s*\\d+)*/gi)||[]).join(' ').match(/\\d+/g)||[];const ns=ps.length?ps:(cl.match(/\\b\\d+\\b/g)||[]);c+=new Set(ns.map(Number).filter(k=>k>0)).size;}return c===n;});};";

assert.strictEqual(
  baseParts.lines[1220].slice(3, 3 + UX_DECL.length),
  UX_DECL,
  'UX_DECL does not match LIB[1220] verbatim'
);
assert(
  baseParts.lines[1219].includes("}if(x.rule==='K-UNX'&&x.a){"),
  'Expected }if(x.rule===\'K-UNX\'&&x.a){ anchor in LIB[1219]'
);
assert(
  baseParts.lines[1220].startsWith('   ' + UX_DECL + 'if(x.asm){'),
  'Expected UX_DECL before if(x.asm){ in LIB[1220]'
);

const patchSpec = {
  package: 'REVISION 30 (REV30-UXDROP-SCOPE-FIX)',
  workflow: 'main',
  expect_base_versionId: baseMain.versionId,
  expect_lib_sha16: baseLibSha16,
  ops: [
    {
      id: 'R30-SL-1219',
      target: 'lib',
      lib_index: 1219,
      find: "}if(x.rule==='K-UNX'&&x.a){",
      replace: '}' + UX_DECL + "if(x.rule==='K-UNX'&&x.a){",
    },
    {
      id: 'R30-SL-1220',
      target: 'lib',
      lib_index: 1220,
      find: '   ' + UX_DECL + 'if(x.asm){',
      replace: '   if(x.asm){',
    },
  ],
};

const patchPath = path.join(OUT_DIR, 'patch_rev30_main.json');
const candMainPath = path.join(OUT_DIR, 'wf_main_rev30_candidate.json');
const opsPath = path.join(OUT_DIR, 'update_workflow_ops_rev30.json');
const revertPath = path.join(OUT_DIR, 'revert_rev30.json');
const diffPath = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const auditCandPath = path.join(OUT_DIR, 'audit_rev30_report.json');
const manifestPath = path.join(OUT_DIR, 'manifest.json');

fs.writeFileSync(patchPath, JSON.stringify(patchSpec, null, 2), 'utf8');

const repackLedger = repack(baseMainFull, patchPath, candMainPath);
const candMain = JSON.parse(fs.readFileSync(candMainPath, 'utf8'));
const candMainCanon = canonMd5(candMain);

// Verify unpack on Main and Child (using Candidate Main's Shared Library)
const uMain = unpack(candMainPath, path.join(OUT_DIR, 'unpacked_wf_main_rev30_candidate'));
assert(uMain.report.ok, 'Main unpack_lib failed: ' + JSON.stringify(uMain.report.failures));
const uChild = unpack(baseChildFull, path.join(OUT_DIR, 'unpacked_wf_child_rev27_with_rev30_lib'), { libFrom: candMainPath });
assert(uChild.report.ok, 'Child unpack_lib failed: ' + JSON.stringify(uChild.report.failures));

// Full ledger metadata including verify_rest_of_json_identical
const candLibNode = candMain.nodes.find(n => n.name === 'Shared Library');
const candParts = libcore.splitLib(candLibNode.parameters.jsCode);
const newLibSha16 = libcore.libSha16(candParts.lines);
const newMapSha16Engine = libcore.mapSha16(candParts.map, 'engine');
assert.strictEqual(candParts.lines.length, 3953);
assert.strictEqual(libcore.verifyIdx(candParts).ok, true);

// Compile check on all 82 rebuilt MAP sources and all non-stub Main & Child Code nodes
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
for (const k of Object.keys(candParts.map)) {
  const rebuilt = libcore.rebuild(candParts.lines, candParts.map[k]);
  assert.strictEqual(rebuilt.length, candParts.map[k].n, 'MAP n mismatch for ' + k);
  new AsyncFunction('$', '$input', rebuilt);
}
for (const wf of [candMain, baseChild]) {
  for (const n of wf.nodes) {
    if (n.name === 'Shared Library') continue;
    if (n.parameters && typeof n.parameters.jsCode === 'string') {
      new AsyncFunction('$', '$input', n.parameters.jsCode);
    }
  }
}

// Verify exact modified node count in Main = 1 (Shared Library) and 0 unintended diffs on other 498 nodes
const modifiedNodes = [];
const unchangedConsumerStubHashes = {};
for (const cn of candMain.nodes) {
  const bn = baseMain.nodes.find(x => x.name === cn.name);
  assert(bn, 'Missing base node ' + cn.name);
  const bJson = pyJsonDumps(bn);
  const cJson = pyJsonDumps(cn);
  if (bJson !== cJson) modifiedNodes.push(cn.name);
  else if (EXPECTED_USERS.includes(cn.name)) {
    unchangedConsumerStubHashes[cn.name] = {
      id: cn.id,
      type: cn.type,
      role: 'main_runtime_stub_reads_shared_library',
      modified: false,
      sha256: sha256(pyJsonDumps(cn.parameters)),
      js_sha256: sha256(cn.parameters.jsCode),
      js_len: cn.parameters.jsCode.length,
    };
  }
}
assert.deepStrictEqual(modifiedNodes, ['Shared Library'], 'Expected ONLY Shared Library node JSON to change in Main');
assert.strictEqual(
  JSON.stringify(candMain.connections),
  JSON.stringify(baseMain.connections),
  'Main connections unexpectedly modified'
);

// Verify exact MAP sources changed = 10 EXPECTED_USERS out of 82
const rebuiltMapConsumers = {};
const mapSourcesChanged = [];
for (const k of Object.keys(candParts.map)) {
  const bSrc = libcore.rebuild(baseParts.lines, baseParts.map[k]);
  const cSrc = libcore.rebuild(candParts.lines, candParts.map[k]);
  if (bSrc !== cSrc) {
    mapSourcesChanged.push(k);
    const inMain = candMain.nodes.find(x => x.name === k);
    const inChild = baseChild.nodes.find(x => x.name === k);
    rebuiltMapConsumers[k] = {
      location: inMain ? (inChild ? 'main (primary static stub) + child (pass.h dynamic)' : 'main static stub ($Shared Library)') : 'child dynamic stub (ASK 578 pass.lib)',
      node_id_main: inMain ? inMain.id : null,
      node_id_child: inChild ? inChild.id : null,
      before_n: baseParts.map[k].n,
      after_n: candParts.map[k].n,
      delta_bytes: candParts.map[k].n - baseParts.map[k].n,
      before_src_sha256: sha256(bSrc),
      after_src_sha256: sha256(cSrc),
      compile_ok: true,
    };
  }
}
assert.deepStrictEqual(mapSourcesChanged.sort(), EXPECTED_USERS.slice().sort(), 'Changed MAP sources mismatch');

// Run full AST scope audit on Candidate Main + all 5 live subworkflows
const candOutOfScope = [];
const candTdz = [];
const candParseErr = [];
const candUndec = [];
const candTryUndec = [];
let mapParsed = 0, nonStubParsed = 0;

for (const k of Object.keys(candParts.map)) {
  const src = libcore.rebuild(candParts.lines, candParts.map[k]);
  try {
    const res = analyzeScope(src, { params: ['$', '$input'] });
    mapParsed++;
    for (const f of res.findings) {
      const rec = { source: 'MAP:' + k, ...f };
      if (f.kind === 'OUT_OF_SCOPE_LEXICAL') candOutOfScope.push(rec);
      else if (f.kind === 'SAME_BLOCK_TDZ') candTdz.push(rec);
      else if (f.kind === 'UNDECLARED_IDENT') candUndec.push(rec);
      else if (f.kind === 'UNDECLARED_IN_TRY') candTryUndec.push(rec);
    }
  } catch (e) {
    candParseErr.push({ source: 'MAP:' + k, error: e.message });
  }
}
const wfAuditInputs = [['main', candMain], ...SUBWORKFLOW_RELS.map(r => [path.basename(r), JSON.parse(fs.readFileSync(path.join(ROOT, r), 'utf8'))])];
for (const [label, wf] of wfAuditInputs) {
  for (const n of wf.nodes) {
    if (n.name === 'Shared Library') continue;
    const code = n.parameters && typeof n.parameters.jsCode === 'string' ? n.parameters.jsCode : null;
    if (code === null || libcore.isStub(code)) continue;
    try {
      const res = analyzeScope(code, { params: ['$', '$input', '$json', '$execution', '$runIndex', 'items'] });
      nonStubParsed++;
      for (const f of res.findings) {
        const rec = { source: label + ':' + n.name, ...f };
        if (f.kind === 'OUT_OF_SCOPE_LEXICAL') candOutOfScope.push(rec);
        else if (f.kind === 'SAME_BLOCK_TDZ') candTdz.push(rec);
        else if (f.kind === 'UNDECLARED_IDENT') candUndec.push(rec);
        else if (f.kind === 'UNDECLARED_IN_TRY') candTryUndec.push(rec);
      }
    } catch (e) {
      candParseErr.push({ source: label + ':' + n.name, error: e.message });
    }
  }
}
assert.strictEqual(mapParsed, Object.keys(candParts.map).length);
assert.strictEqual(candParseErr.length, 0, 'AST parse errors in candidate: ' + JSON.stringify(candParseErr));
assert.strictEqual(candOutOfScope.length, 0, 'Remaining OUT_OF_SCOPE_LEXICAL in candidate: ' + JSON.stringify(candOutOfScope));
assert.strictEqual(candTdz.length, 0, 'SAME_BLOCK_TDZ in candidate: ' + JSON.stringify(candTdz));

const candAuditReport = {
  audited_target: 'candidate/rev30_uxdrop_scope_fix/wf_main_rev30_candidate.json',
  map_entries_parsed: mapParsed,
  map_entries_total: Object.keys(candParts.map).length,
  non_stub_nodes_parsed: nonStubParsed,
  parse_errors_count: candParseErr.length,
  out_of_scope_lexical_count: candOutOfScope.length,
  same_block_tdz_count: candTdz.length,
  unguarded_undeclared_count: candUndec.length,
  unguarded_undeclared: candUndec,
  try_undeclared_count: candTryUndec.length,
  try_undeclared: candTryUndec,
};
fs.writeFileSync(auditCandPath, JSON.stringify(candAuditReport, null, 2), 'utf8');

// Write repack report explicitly beside wf_main_rev30_candidate.json
const fullRepackReport = {
  ...repackLedger,
  verify_main: {
    checks: uMain.report.checks,
    failures: uMain.report.failures,
    lib_sha16: uMain.report.lib_sha16,
    header_sha: uMain.report.header_sha,
    map_sha16_engine: uMain.report.map_sha16_engine,
  },
  verify_child: {
    checks: uChild.report.checks,
    failures: uChild.report.failures,
    stub_nodes: uChild.report.stub_nodes,
  },
  ok: uMain.report.ok && uChild.report.ok && candOutOfScope.length === 0,
};
fs.writeFileSync(candMainPath + '.report.json', JSON.stringify(fullRepackReport, null, 2), 'utf8');

// Write standalone update_workflow_ops_rev30.json and revert_rev30.json + verify exact roundtrips
const updateOpsObj = {
  workflowId: baseMain.id,
  baseVersionId: baseMain.versionId,
  operations: [
    {
      type: 'updateNode',
      nodeName: 'Shared Library',
      nodeId: baseLibNode.id,
      updates: {
        parameters: {
          jsCode: candLibNode.parameters.jsCode,
        },
      },
    },
  ],
};
const revertOpsObj = {
  workflowId: baseMain.id,
  restoreVersionId: baseMain.versionId,
  reverts_to: {
    path: BASES.main.rel,
    id: BASES.main.id,
    versionId: baseMain.versionId,
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  operations: [
    {
      type: 'updateNode',
      nodeName: 'Shared Library',
      nodeId: baseLibNode.id,
      updates: {
        parameters: {
          jsCode: baseLibNode.parameters.jsCode,
        },
      },
    },
  ],
};

const forwardApplied = applyUpdateOps(baseMain, updateOpsObj);
assert.strictEqual(canonMd5(forwardApplied).md5, candMainCanon.md5, 'Forward op canon_md5 mismatch');
assert.strictEqual(pyJsonDumps(forwardApplied), pyJsonDumps(candMain), 'Forward op full JSON mismatch');

const revertedWf = applyUpdateOps(candMain, revertOpsObj);
assert.strictEqual(canonMd5(revertedWf).md5, baseMainCanon.md5, 'Revert canon_md5 mismatch');
assert.strictEqual(canonMd5(revertedWf).bytes, baseMainCanon.bytes, 'Revert canon_bytes mismatch');
assert.strictEqual(pyJsonDumps(revertedWf), pyJsonDumps(baseMain), 'Full canonical revert mismatch');

const guardrails = checkGuardrails([patchSpec.ops[0].replace, patchSpec.ops[1].replace].join('\n'));
for (const [k, v] of Object.entries(guardrails)) {
  assert.strictEqual(v, 0, 'Guardrail failed: ' + k + '=' + v);
}

const s1Lines = [
  '# Revision 30 (`REV30-UXDROP-SCOPE-FIX`, `#871`/`#881`) Verbatim Diffs',
  '',
  `- Main Base (\`${BASES.main.rel}\`, \`versionId=${baseMain.versionId}\`, \`canon_md5=${baseMainCanon.md5}\`)`,
  `- Main Candidate (\`candidate/rev30_uxdrop_scope_fix/wf_main_rev30_candidate.json\`, \`canon_md5=${candMainCanon.md5}\`, \`canon_bytes=${candMainCanon.bytes}\`)`,
  `- Child Workflow (\`${BASES.child_ref.rel}\`, \`versionId=${baseChild.versionId}\`, \`canon_md5=${baseChildCanon.md5}\`): UNCHANGED (\`child_changed=false\`; \`R2 Alternate Cure Normalize\` and \`R2 Alternate Merge Seat\` read Main \`Shared Library\` dynamically via \`ASK 578\` \`pass.lib\`).`,
  '- Sibling Sub-Workflows (`ppj`, `direct`, `early_alt`, `cure`): UNCHANGED.',
  `- Main nodes modified: \`1\` (\`Shared Library\`, all \`8\` Main consumer stubs are runtime \`/*STUB*/\` loaders with unchanged \`jsCode\`; \`498\` of \`499\` Main nodes byte-identical).`,
  `- Shared Library MAP entries rebuilt: \`${mapSourcesChanged.length}\` (${mapSourcesChanged.join(', ')}).`,
  '',
  '### `main` `Shared Library` `LIB[1219]` -- `R30-SL-1219`',
  'Before:',
  '```js',
  baseParts.lines[1219],
  '```',
  'After:',
  '```js',
  candParts.lines[1219],
  '```',
  '',
  '### `main` `Shared Library` `LIB[1220]` -- `R30-SL-1220`',
  'Before:',
  '```js',
  baseParts.lines[1220],
  '```',
  'After:',
  '```js',
  candParts.lines[1220],
  '```',
  '',
];

const updateStr = JSON.stringify(updateOpsObj, null, 2);
const revertStr = JSON.stringify(revertOpsObj, null, 2);
const diffStr = s1Lines.join('\n');
fs.writeFileSync(opsPath, updateStr, 'utf8');
fs.writeFileSync(revertPath, revertStr, 'utf8');
fs.writeFileSync(diffPath, diffStr, 'utf8');

const candStr = fs.readFileSync(candMainPath, 'utf8');
const patchStr = fs.readFileSync(patchPath, 'utf8');

const nodeHashes = {
  'Shared Library': {
    id: candLibNode.id,
    type: candLibNode.type,
    added: false,
    before_sha256: sha256(pyJsonDumps(baseLibNode.parameters)),
    after_sha256: sha256(pyJsonDumps(candLibNode.parameters)),
    before_js_sha256: sha256(baseLibNode.parameters.jsCode),
    after_js_sha256: sha256(candLibNode.parameters.jsCode),
    before_js_len: baseLibNode.parameters.jsCode.length,
    after_js_len: candLibNode.parameters.jsCode.length,
  },
};

const manifest = {
  package: 'REVISION 30 (REV30-UXDROP-SCOPE-FIX)',
  strictly_offline: true,
  scope:
    'Hoist const __uxDropSz=... and const __uxRestOk=... out of block LIB[1220] (`if(x.rule===\'K-UNX\'&&x.a)\`) to LIB[1219] immediately above `if(x.rule===\'K-UNX\'&&x.a)` in Shared Library so plain `!x.a` `K-UNX` branch at LIB[1228] no longer throws `ReferenceError: __uxDropSz is not defined`. All 10 consumer MAP sources rebuilt inside Shared Library (`/*MIDX*/`, `/*LIDX*/`, `/*MAP*/`, header); all 8 Main consumer nodes + 2 Child `R2` nodes are dynamic runtime `/*STUB*/` loaders with identical `jsCode`. Child & 4 sibling sub-workflows untouched.',
  workflow_id: baseMain.id,
  workflow_name: BASES.main.name,
  base_snapshot: BASES.main.rel,
  base_version_id: baseMain.versionId,
  base_canon_md5: baseMainCanon.md5,
  base_canon_bytes: baseMainCanon.bytes,
  candidate_file: 'candidate/rev30_uxdrop_scope_fix/wf_main_rev30_candidate.json',
  candidate_canon_md5: candMainCanon.md5,
  candidate_canon_bytes: candMainCanon.bytes,
  base_lib_sha16: baseLibSha16,
  lib_sha16: newLibSha16,
  shared_library_changed: true,
  child_changed: false,
  ppj_changed: false,
  direct_changed: false,
  early_alt_changed: false,
  cure_changed: false,
  modified_node_count: modifiedNodes.length,
  modified_nodes: modifiedNodes,
  consumer_map_entries_rebuilt_count: mapSourcesChanged.length,
  consumer_map_entries_rebuilt: mapSourcesChanged,
  node_hashes: nodeHashes,
  unchanged_main_consumer_stubs: unchangedConsumerStubHashes,
  rebuilt_map_consumers: rebuiltMapConsumers,
  child_ref: {
    id: BASES.child_ref.id,
    base_path: BASES.child_ref.rel,
    versionId: baseChild.versionId,
    canon_md5: baseChildCanon.md5,
    canon_bytes: baseChildCanon.bytes,
  },
  shared_library: {
    base_sha16: baseLibSha16,
    new_sha16: newLibSha16,
    base_map_sha16_engine: baseMapSha16Engine,
    new_map_sha16_engine: newMapSha16Engine,
    lines_count: candParts.lines.length,
    lines_changed: [1219, 1220],
    map_n_changed: repackLedger.map_n_changed,
    idx_verified: true,
    main_unpack_ok: uMain.report.ok,
    main_stub_nodes: Object.keys(uMain.report.stubs).length,
    child_unpack_ok: uChild.report.ok,
    child_stub_nodes: Object.keys(uChild.report.stubs).length,
  },
  ast_scope_audit: {
    map_entries_parsed: mapParsed,
    map_entries_total: Object.keys(candParts.map).length,
    non_stub_nodes_parsed: nonStubParsed,
    parse_errors_count: candParseErr.length,
    out_of_scope_lexical_count: candOutOfScope.length,
    same_block_tdz_count: candTdz.length,
  },
  guardrails,
  workflows: {
    main: {
      id: baseMain.id,
      base_path: BASES.main.rel,
      base_versionId: baseMain.versionId,
      base_canon_md5: baseMainCanon.md5,
      base_canon_bytes: baseMainCanon.bytes,
      cand_canon_md5: candMainCanon.md5,
      cand_canon_bytes: candMainCanon.bytes,
      ops_count: updateOpsObj.operations.length,
      nodes_modified: modifiedNodes,
      nodes_added: [],
      node_hashes: nodeHashes,
      revert_exact_match: true,
    },
  },
  files: {
    'wf_main_rev30_candidate.json': { bytes: Buffer.byteLength(candStr, 'utf8'), sha256_16: sha256_16(candStr) },
    'patch_rev30_main.json': { bytes: Buffer.byteLength(patchStr, 'utf8'), sha256_16: sha256_16(patchStr) },
    'update_workflow_ops_rev30.json': { bytes: Buffer.byteLength(updateStr, 'utf8'), sha256_16: sha256_16(updateStr) },
    'revert_rev30.json': { bytes: Buffer.byteLength(revertStr, 'utf8'), sha256_16: sha256_16(revertStr) },
    's1_verbatim_diffs.md': { bytes: Buffer.byteLength(diffStr, 'utf8'), sha256_16: sha256_16(diffStr) },
    'audit_rev30_report.json': { bytes: Buffer.byteLength(JSON.stringify(candAuditReport, null, 2), 'utf8'), sha256_16: sha256_16(JSON.stringify(candAuditReport, null, 2)) },
  },
};

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  base_canon_md5: baseMainCanon.md5,
  cand_canon_md5: candMainCanon.md5,
  cand_canon_bytes: candMainCanon.bytes,
  base_lib_sha16: baseLibSha16,
  new_lib_sha16: newLibSha16,
  base_map_sha16_engine: baseMapSha16Engine,
  new_map_sha16_engine: newMapSha16Engine,
  modified_nodes: modifiedNodes,
  map_sources_changed: mapSourcesChanged,
  ast_scope_audit: manifest.ast_scope_audit,
  main_stubs: Object.keys(uMain.report.stubs).length,
  child_stubs: Object.keys(uChild.report.stubs).length,
}, null, 2));
