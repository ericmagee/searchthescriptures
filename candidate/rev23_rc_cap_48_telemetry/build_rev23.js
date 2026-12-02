'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const BASE_MAIN_REL = 'live_snapshots/wf_main_rev22_bsb_readback.json';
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
    id: 'R23-INIT-CAP48',
    node: 'Init with Guards',
    target: [
      "let rcRaw=[];try{rcRaw=$('Retrieve Held Conclusions').all().map(i=>i.json).filter(x=>x&&x.id!==undefined);}catch(e){rcRaw=[];}",
      "const rcSeen=new Set();const rc=[];for(const x of rcRaw){const k=String(x.status)+'#'+String(x.id);if(!rcSeen.has(k)&&rc.length<40){rcSeen.add(k);rc.push(x);}}",
      "const rcLab=x=>((x.kind==='SIGHT'||String(x.status).indexOf('SIGHT/')===0)?('S-'+x.id):('#'+x.id));const labels=rc.map(rcLab);",
    ].join('\n'),
    replacement: [
      "const rcLab=x=>((x.kind==='SIGHT'||String(x.status).indexOf('SIGHT/')===0)?('S-'+x.id):('#'+x.id));",
      "let rcRaw=[];let rc_rpc_error=null;try{const __all=$('Retrieve Held Conclusions').all().map(i=>i.json);const __err=__all.find(x=>x&&(x.error!==undefined||(x.message!==undefined&&x.id===undefined)||(x.code!==undefined&&x.id===undefined)));if(__err)rc_rpc_error=String(typeof __err.error==='object'&&__err.error?(__err.error.message||JSON.stringify(__err.error)):(__err.error||__err.message||__err.code||'rpc error')).replace(/[\\[\\]\\r\\n]+/g,' ').slice(0,200);rcRaw=__all.filter(x=>x&&x.id!==undefined);}catch(e){rcRaw=[];rc_rpc_error=String(e&&e.message||e).replace(/[\\[\\]\\r\\n]+/g,' ').slice(0,200);}",
      "const RC_CAP=48;const rcSeen=new Set();const rc=[];const rc_dropped_labels=[];let rc_raw_count=0;for(const x of rcRaw){const k=String(x.status)+'#'+String(x.id);if(rcSeen.has(k))continue;rcSeen.add(k);rc_raw_count++;if(rc.length<RC_CAP)rc.push(x);else rc_dropped_labels.push(rcLab(x));}",
      "const labels=rc.map(rcLab);",
    ].join('\n'),
  },
  {
    id: 'R23-INIT-CUSTOMDATA',
    node: 'Init with Guards',
    target:
      "$execution.customData.set('rc_count',String(rc.length));$execution.customData.set('rc_linked_count',String(rcLinked.length));",
    replacement:
      "$execution.customData.set('rc_count',String(rc.length));$execution.customData.set('rc_raw_count',String(rc_raw_count));$execution.customData.set('rc_linked_count',String(rcLinked.length));",
  },
  {
    id: 'R23-INIT-OUTPUT',
    node: 'Init with Guards',
    target:
      'rc_labels:labels,rc_linked:rcLinked,',
    replacement:
      'rc_labels:labels,rc_linked:rcLinked,rc_count:rc.length,rc_raw_count,rc_dropped_labels,rc_rpc_error,',
  },
  {
    id: 'R23-BSB-AUDIT',
    node: 'Build Save Body',
    target:
      "const RN=FF.length?FF.join(' '):null;",
    replacement:
      "try{const __ig=$('Init with Guards').first().json||{};const __rcN=Number(__ig.rc_count!=null?__ig.rc_count:((__ig.rc_labels||[]).length));const __rcR=Number(__ig.rc_raw_count!=null?__ig.rc_raw_count:__rcN);const __rcD=Array.isArray(__ig.rc_dropped_labels)?__ig.rc_dropped_labels:[];const __rcE=__ig.rc_rpc_error?String(__ig.rc_rpc_error).replace(/[\\[\\]\\r\\n]+/g,' ').slice(0,200):null;if(__rcR>__rcN)FF.push('[AUDIT: HELD RECORD CAP (record-only) -- RAW: '+__rcR+'; KEPT: '+__rcN+'; DROPPED ('+__rcD.length+'): '+(__rcD.length?__rcD.join(', '):'none')+']');if(__rcE||__rcR===0)FF.push('[AUDIT: HELD RECORD EMPTY/ERROR (record-only) -- '+(__rcE?'RPC ERROR: '+__rcE:'0 ROWS RETURNED (fought without held record)')+'; RAW: '+__rcR+'; KEPT: '+__rcN+']');}catch(e){}\nconst RN=FF.length?FF.join(' '):null;",
  },
];

const candMain = JSON.parse(baseMainRaw);
const touchedNodes = ['Init with Guards', 'Build Save Body'];
const beforeCode = {};
const afterCode = {};

for (const nm of touchedNodes) {
  beforeCode[nm] = candMain.nodes.find(x => x.name === nm).parameters.jsCode;
}
for (const op of OPS) {
  const nd = candMain.nodes.find(x => x.name === op.node);
  nd.parameters.jsCode = applyOp(nd.parameters.jsCode, op);
}
for (const nm of touchedNodes) {
  afterCode[nm] = candMain.nodes.find(x => x.name === nm).parameters.jsCode;
  new vm.Script('(async function(){\n' + afterCode[nm] + '\n})');
}

// Guardrails on added code
const addedText = OPS.map(op => op.replacement.replace(op.target, '')).join('\n');
const guardChecks = {
  emDash: (addedText.match(/\u2014/g) || []).length,
  cr: (addedText.match(/\r/g) || []).length,
  r040: (addedText.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length,
  s3: (addedText.match(/\b(claude-|gpt-|gemini-|grok-|deepseek-|qwen|xiaomi\/|anthropic\/|openai\/|google\/)\b/gi) || []).length,
};
for (const [k, v] of Object.entries(guardChecks)) {
  if (v !== 0) throw new Error('Guardrail violation: ' + k + '=' + v);
}

const candMainPath = path.join(OUT_DIR, 'wf_main_rev23_candidate.json');
const candMainJson = JSON.stringify(candMain, null, 2);
fs.writeFileSync(candMainPath, candMainJson, 'utf8');
const candMainCanon = canonMd5(candMain);

const patchObj = {
  package: 'REVISION 23 (REV23-RC-CAP-48-TELEMETRY)',
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    versionId: baseMain.versionId || 'efde2e31-07b5-4e6a-b214-d98f3e5a0c15',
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
const patchPath = path.join(OUT_DIR, 'patch_rev23_main.json');
fs.writeFileSync(patchPath, JSON.stringify(patchObj, null, 2), 'utf8');

const revertObj = {
  package: 'REVISION 23 (REV23-RC-CAP-48-TELEMETRY)',
  reverts_to: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    versionId: baseMain.versionId || 'efde2e31-07b5-4e6a-b214-d98f3e5a0c15',
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  nodes: touchedNodes.map(name => ({
    name,
    before_sha256: sha256hex(beforeCode[name]),
    after_sha256: sha256hex(afterCode[name]),
    jsCode: beforeCode[name],
  })),
};
const revertPath = path.join(OUT_DIR, 'revert_main_rev23.json');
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
  '# Revision 23 (`REV23-RC-CAP-48-TELEMETRY`, `WALL-13788` Part B) Verbatim Diffs',
  '',
  '- Base Main: `' + BASE_MAIN_REL + '` (`versionId=' + (baseMain.versionId || 'efde2e31-07b5-4e6a-b214-d98f3e5a0c15') + '`, `canon_md5=' + baseMainCanon.md5 + '`, `canon_bytes=' + baseMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Candidate Main: `candidate/rev23_rc_cap_48_telemetry/wf_main_rev23_candidate.json` (`canon_md5=' + candMainCanon.md5 + '`, `canon_bytes=' + candMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Live Child: `' + BASE_CHILD_REL + '` (`versionId=' + (baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7') + '`, `canon_md5=' + baseChildCanon.md5 + '`, `child_changed=false`)',
  '- Shared Library modified: `false`',
  '- Guardrail scan on added code: `' + JSON.stringify(guardChecks) + '`',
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
  package: 'REVISION 23 (REV23-RC-CAP-48-TELEMETRY)',
  scope: 'WALL-13788 Part B (Init with Guards rc cap 40->48 + dropped/empty/RPC-error telemetry in Build Save Body review_notes)',
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    versionId: baseMain.versionId || 'efde2e31-07b5-4e6a-b214-d98f3e5a0c15',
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
    'wf_main_rev23_candidate.json': {
      bytes: fs.statSync(candMainPath).size,
      sha256_16: sha256hex(fs.readFileSync(candMainPath)).slice(0, 16),
    },
    'patch_rev23_main.json': {
      bytes: fs.statSync(patchPath).size,
      sha256_16: sha256hex(fs.readFileSync(patchPath)).slice(0, 16),
    },
    'revert_main_rev23.json': {
      bytes: fs.statSync(revertPath).size,
      sha256_16: sha256hex(fs.readFileSync(revertPath)).slice(0, 16),
    },
    's1_verbatim_diffs.md': {
      bytes: fs.statSync(diffsPath).size,
      sha256_16: sha256hex(fs.readFileSync(diffsPath)).slice(0, 16),
    },
  },
};
const manifestPath = path.join(OUT_DIR, 'manifest_rev23_rc_cap48.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  base_canon_md5: baseMainCanon.md5,
  cand_canon_md5: candMainCanon.md5,
  cand_canon_bytes: candMainCanon.bytes,
  lib_sha16: baseLibSha16,
  revert_exact_match: true,
}, null, 2));
