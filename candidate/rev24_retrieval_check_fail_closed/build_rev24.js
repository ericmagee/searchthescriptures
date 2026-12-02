'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const BASE_MAIN_REL = 'live_snapshots/wf_main_rev23_readback.json';
const BASE_CHILD_REL = 'live_snapshots/wf_child_rev19_readback.json';

function sha256hex(v) {
  return crypto.createHash('sha256').update(v).digest('hex');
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
function applyOp(src, op) {
  const i = src.indexOf(op.target);
  if (i < 0) throw new Error('Anchor not found for ' + op.id + ' in ' + op.node);
  if (src.indexOf(op.target, i + 1) >= 0) throw new Error('Duplicate anchor for ' + op.id + ' in ' + op.node);
  return src.slice(0, i) + op.replacement + src.slice(i + op.target.length);
}

const baseMainRaw = fs.readFileSync(path.join(ROOT, BASE_MAIN_REL), 'utf8');
const baseMain = JSON.parse(baseMainRaw);
const baseMainCanon = canonMd5(baseMain);
const baseChild = JSON.parse(fs.readFileSync(path.join(ROOT, BASE_CHILD_REL), 'utf8'));
const baseChildCanon = canonMd5(baseChild);

const baseLibCode = baseMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const baseLibSha16 = libcore.libSha16(libcore.splitLib(baseLibCode).lines);

const OPS = [
  {
    id: 'R24-RC-FAIL-CLOSED',
    node: 'Retrieval Check',
    node_id: '72ef2038-c202-44c6-9509-e54f3d11e588',
    target: [
      "const S=$('Init Seats').first().json;const items=$input.all().map(i=>i.json);const er=items.find(x=>x&&x.error);",
      "let msg=null;if(er){const e=er.error;msg=(e&&(e.message||e.description))?String(e.message||e.description).slice(0,300):JSON.stringify(e).slice(0,300);}",
    ].join('\n'),
    replacement: [
      "const S=$('Init Seats').first().json;const items=$input.all().map(i=>i.json);const er=items.find(x=>x&&(x.error!==undefined||(x.message!==undefined&&x.id===undefined)||(x.code!==undefined&&x.id===undefined)));",
      "let msg=null;if(er){const e=er.error!==undefined?er.error:er;msg=(e&&(e.message||e.description))?((er.error===undefined&&er.code?String(er.code)+': ':'')+String(e.message||e.description)).slice(0,300):String(typeof e==='string'?(e||'empty error'):JSON.stringify(e)).slice(0,300);}",
    ].join('\n'),
  },
];

const candMain = JSON.parse(baseMainRaw);
const touchedNodes = ['Retrieval Check'];
const beforeCode = {};
const afterCode = {};

for (const nm of touchedNodes) {
  beforeCode[nm] = candMain.nodes.find(x => x.name === nm).parameters.jsCode;
}
for (const op of OPS) {
  const nd = candMain.nodes.find(x => x.name === op.node);
  if (op.node_id && nd.id !== op.node_id) {
    throw new Error('Node ID mismatch for ' + op.node + ': expected ' + op.node_id + ', got ' + nd.id);
  }
  nd.parameters.jsCode = applyOp(nd.parameters.jsCode, op);
}
for (const nm of touchedNodes) {
  afterCode[nm] = candMain.nodes.find(x => x.name === nm).parameters.jsCode;
  new vm.Script('(async function(){\n' + afterCode[nm] + '\n})');
}

// Guardrails on added/replaced code
const addedText = OPS.map(op => op.replacement).join('\n');
const guardChecks = {
  emDash: (addedText.match(/\u2014/g) || []).length,
  cr: (addedText.match(/\r/g) || []).length,
  r040: (addedText.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length,
  s3: (addedText.match(/\b(claude-|gpt-|gemini-|grok-|deepseek-|qwen|xiaomi\/|anthropic\/|openai\/|google\/)\b/gi) || []).length,
};
for (const [k, v] of Object.entries(guardChecks)) {
  if (v !== 0) throw new Error('Guardrail violation: ' + k + '=' + v);
}

const candMainPath = path.join(OUT_DIR, 'wf_main_rev24_candidate.json');
const candMainJson = JSON.stringify(candMain, null, 2);
fs.writeFileSync(candMainPath, candMainJson, 'utf8');
const candMainCanon = canonMd5(candMain);

const patchObj = {
  package: 'REVISION 24 (REV24-RETRIEVAL-CHECK-FAIL-CLOSED)',
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    versionId: baseMain.versionId || '632aa414-7b55-4a05-a075-6d116e58a43b',
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
    lib_sha16: baseLibSha16,
  },
  target_main: {
    canon_md5: candMainCanon.md5,
    canon_bytes: candMainCanon.bytes,
    lib_sha16: baseLibSha16,
  },
  ops: OPS,
};
const patchPath = path.join(OUT_DIR, 'patch_rev24_main.json');
fs.writeFileSync(patchPath, JSON.stringify(patchObj, null, 2), 'utf8');

const revertObj = {
  package: 'REVISION 24 (REV24-RETRIEVAL-CHECK-FAIL-CLOSED)',
  reverts_to: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    versionId: baseMain.versionId || '632aa414-7b55-4a05-a075-6d116e58a43b',
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  nodes: touchedNodes.map(name => ({
    name,
    id: baseMain.nodes.find(x => x.name === name).id,
    before_sha256: sha256hex(beforeCode[name]),
    after_sha256: sha256hex(afterCode[name]),
    jsCode: beforeCode[name],
  })),
};
const revertPath = path.join(OUT_DIR, 'revert_main_rev24.json');
fs.writeFileSync(revertPath, JSON.stringify(revertObj, null, 2), 'utf8');

// Verify revert round-trip
const revWf = JSON.parse(candMainJson);
for (const rn of revertObj.nodes) {
  revWf.nodes.find(x => x.name === rn.name).parameters.jsCode = rn.jsCode;
}
const revCanon = canonMd5(revWf);
if (revCanon.md5 !== baseMainCanon.md5 || revCanon.bytes !== baseMainCanon.bytes) {
  throw new Error('Revert mismatch');
}

const diffLines = [
  '# Revision 24 (`REV24-RETRIEVAL-CHECK-FAIL-CLOSED`, `WALL-13799` Part A) Verbatim Diffs',
  '',
  '- Base Main: `' + BASE_MAIN_REL + '` (`versionId=' + (baseMain.versionId || '632aa414-7b55-4a05-a075-6d116e58a43b') + '`, `canon_md5=' + baseMainCanon.md5 + '`, `canon_bytes=' + baseMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Candidate Main: `candidate/rev24_retrieval_check_fail_closed/wf_main_rev24_candidate.json` (`canon_md5=' + candMainCanon.md5 + '`, `canon_bytes=' + candMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Live Child: `' + BASE_CHILD_REL + '` (`versionId=' + (baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7') + '`, `canon_md5=' + baseChildCanon.md5 + '`, `child_changed=false`)',
  '- Shared Library modified: `false`',
  '- Nodes modified: `Retrieval Check` (`id=72ef2038-c202-44c6-9509-e54f3d11e588`) ONLY',
  '- Guardrail scan on replacement code: `' + JSON.stringify(guardChecks) + '`',
  '',
];
for (const op of OPS) {
  diffLines.push('## `' + op.node + '` (`' + op.id + '`)');
  diffLines.push('Before:');
  diffLines.push('```js');
  diffLines.push(op.target);
  diffLines.push('```');
  diffLines.push('After:');
  diffLines.push('```js');
  diffLines.push(op.replacement);
  diffLines.push('```');
  diffLines.push('');
}
const diffsPath = path.join(OUT_DIR, 's1_verbatim_diffs.md');
fs.writeFileSync(diffsPath, diffLines.join('\n'), 'utf8');

const manifest = {
  package: 'REVISION 24 (REV24-RETRIEVAL-CHECK-FAIL-CLOSED)',
  scope: 'WALL-13799 Part A (Retrieval Check fail-closed on both .error and PostgREST {code, message} error payloads without id)',
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    versionId: baseMain.versionId || '632aa414-7b55-4a05-a075-6d116e58a43b',
    lib_sha16: baseLibSha16,
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  base_child: {
    path: BASE_CHILD_REL,
    id: baseChild.id || 'MqQHRl7mQQ0z8QdT',
    versionId: baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7',
    canon_md5: baseChildCanon.md5,
    canon_bytes: baseChildCanon.bytes,
  },
  child_changed: false,
  shared_library_changed: false,
  main: {
    ops_count: OPS.length,
    nodes_modified: touchedNodes,
    node_hashes: Object.fromEntries(
      touchedNodes.map(nm => [
        nm,
        {
          id: baseMain.nodes.find(x => x.name === nm).id,
          before_len: beforeCode[nm].length,
          after_len: afterCode[nm].length,
          before_sha256: sha256hex(beforeCode[nm]),
          after_sha256: sha256hex(afterCode[nm]),
        },
      ])
    ),
    lib_sha16: baseLibSha16,
    canon_md5: candMainCanon.md5,
    canon_bytes: candMainCanon.bytes,
    revert_exact_match: true,
    guardrails: guardChecks,
  },
  files: {
    'wf_main_rev24_candidate.json': {
      bytes: fs.statSync(candMainPath).size,
      sha256_16: sha256hex(fs.readFileSync(candMainPath)).slice(0, 16),
    },
    'patch_rev24_main.json': {
      bytes: fs.statSync(patchPath).size,
      sha256_16: sha256hex(fs.readFileSync(patchPath)).slice(0, 16),
    },
    'revert_main_rev24.json': {
      bytes: fs.statSync(revertPath).size,
      sha256_16: sha256hex(fs.readFileSync(revertPath)).slice(0, 16),
    },
    's1_verbatim_diffs.md': {
      bytes: fs.statSync(diffsPath).size,
      sha256_16: sha256hex(fs.readFileSync(diffsPath)).slice(0, 16),
    },
  },
};
const manifestPath = path.join(OUT_DIR, 'manifest_rev24_retrieval_check.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  base_canon_md5: baseMainCanon.md5,
  cand_canon_md5: candMainCanon.md5,
  cand_canon_bytes: candMainCanon.bytes,
  lib_sha16: baseLibSha16,
  revert_exact_match: true,
}, null, 2));
