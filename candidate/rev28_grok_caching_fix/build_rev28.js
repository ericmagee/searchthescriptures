#!/usr/bin/env node
'use strict';
/**
 * Deterministic offline builder for Revision 28 (REV28-GROK-CACHING-FIX, #833).
 * Fixes Bug G1 (Main Enforcer Batch & Close Batch endpoint split for RS.enforcer.fam === 'grok')
 * and Bug G2 (per-seat/role sticky routing header `x-grok-conv-id` on direct Grok across
 * Prepare PPJ/Direct/Early Alt/Cure Request + PPJ Call grok header precedence).
 *
 * Strictly offline: reads live_snapshots/, leaves Child workflow (5e17ecd9) untouched,
 * enforces guardrails + VM compilation + exact patch & revert round-trips, and writes
 * candidate JSONs, patches, byte-exact reverts, s1_verbatim_diffs.md, and manifest.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));
const { unpack } = require(path.resolve(__dirname, '..', '..', 'tools', 'unpack_lib.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const BASES = {
  main: {
    rel: 'live_snapshots/wf_main_rev27_readback.json',
    id: 'moMxiV4Irg1uRBZN',
    expectedVidPrefix: '1f644a19',
    expectedMd5: 'f8bdcb00dbeccc177e64e0277b962c2d',
  },
  ppj: {
    rel: 'live_snapshots/wf_ppj_rev26_readback.json',
    id: 'Y1VIsNB6KBrs1znP',
    expectedVidPrefix: '36847e9b',
    expectedMd5: 'bd962a370ef8cb1b831b7023f853f4c8',
  },
  direct: {
    rel: 'live_snapshots/wf_direct_rev26_readback.json',
    id: '4mskYC013vUJARaE',
    expectedVidPrefix: '8fa0b4d6',
    expectedMd5: '6b137cedc546478228f0170edcfc35f1',
  },
  early_alt: {
    rel: 'live_snapshots/wf_early_alt_rev26_readback.json',
    id: 'SX4ZWtgHNs96uBOo',
    expectedVidPrefix: '34eacbf7',
    expectedMd5: '1a5fc75ee855f8dfa0158a5919908fd0',
  },
  cure: {
    rel: 'live_snapshots/wf_cure_rev27_readback.json',
    id: 'c7366RPLb8vdMQg6',
    expectedVidPrefix: '8d37afc4',
    expectedMd5: '0e6feaadd406b0d82e6e7575ff4d5cc2',
  },
  child_ref: {
    rel: 'live_snapshots/wf_child_rev27_readback.json',
    id: 'MqQHRl7mQQ0z8QdT',
    expectedVidPrefix: '5e17ecd9',
    expectedMd5: '717b8670b45d14556dbb024ede83a48f',
  },
};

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
function replaceExact(src, target, replacement, label) {
  const idx = src.indexOf(target);
  assert(idx >= 0, 'Target not found for ' + label);
  assert.strictEqual(src.indexOf(target, idx + 1), -1, 'Target not unique for ' + label);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}
function checkGuardrails(text) {
  return {
    emDash: (text.match(/\u2014/g) || []).length,
    cr: (text.match(/\r/g) || []).length,
    r040: (text.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) || []).length,
    s3: (text.match(/\b(?:D|C)[1-4]\s*\/\s*(?:D|C)[1-4]\b/g) || []).length,
  };
}

// ---------------------------------------------------------------------------
// Load base live readback snapshots
// ---------------------------------------------------------------------------
const baseWfs = {};
const candWfs = {};
const baseCanons = {};
for (const [k, cfg] of Object.entries(BASES)) {
  const full = path.join(ROOT, cfg.rel);
  assert(fs.existsSync(full), 'Missing base snapshot: ' + cfg.rel);
  const wf = JSON.parse(fs.readFileSync(full, 'utf8'));
  assert.strictEqual(wf.id, cfg.id, k + ' id mismatch');
  assert(String(wf.versionId).startsWith(cfg.expectedVidPrefix), k + ' versionId prefix mismatch: got ' + wf.versionId);
  const cm = canonMd5(wf);
  assert.strictEqual(cm.md5, cfg.expectedMd5, k + ' canon_md5 mismatch: got ' + cm.md5);
  baseWfs[k] = wf;
  baseCanons[k] = cm;
  if (k !== 'child_ref') candWfs[k] = JSON.parse(JSON.stringify(wf));
}

const WF_KEYS = ['main', 'ppj', 'direct', 'early_alt', 'cure'];
const wfState = Object.fromEntries(WF_KEYS.map(k => [k, {
  ops: [],
  revertNodes: new Map(),
  revertParams: [],
  addedNodes: [],
  revertConnections: {},
  touchedNames: [],
}]));
const allAddedTexts = [];
const diffSections = [
  '# Revision 28 (`REV28-GROK-CACHING-FIX`, `#833`) Verbatim Diffs',
  '',
  `- Main Base (\`${BASES.main.rel}\`, \`versionId=${baseWfs.main.versionId}\`, \`canon_md5=${baseCanons.main.md5}\`)`,
  `- PPJ Base (\`${BASES.ppj.rel}\`, \`versionId=${baseWfs.ppj.versionId}\`, \`canon_md5=${baseCanons.ppj.md5}\`)`,
  `- Direct Base (\`${BASES.direct.rel}\`, \`versionId=${baseWfs.direct.versionId}\`, \`canon_md5=${baseCanons.direct.md5}\`)`,
  `- Early Alt Base (\`${BASES.early_alt.rel}\`, \`versionId=${baseWfs.early_alt.versionId}\`, \`canon_md5=${baseCanons.early_alt.md5}\`)`,
  `- Cure Base (\`${BASES.cure.rel}\`, \`versionId=${baseWfs.cure.versionId}\`, \`canon_md5=${baseCanons.cure.md5}\`)`,
  `- Child Workflow (\`${BASES.child_ref.rel}\`, \`versionId=${baseWfs.child_ref.versionId}\`, \`canon_md5=${baseCanons.child_ref.md5}\`): UNCHANGED (\`child_changed=false\`; R2 child routes through updated Direct/Cure sub-workflows).`,
  '',
];

function markTouched(wfKey, name) {
  const arr = wfState[wfKey].touchedNames;
  if (!arr.includes(name)) arr.push(name);
}

function recordCodeRevert(wfKey, nodeName, afterCode) {
  const bn = baseWfs[wfKey].nodes.find(n => n.name === nodeName);
  assert(bn, 'Missing node for revert: ' + wfKey + ':' + nodeName);
  wfState[wfKey].revertNodes.set(nodeName, {
    name: nodeName,
    id: bn.id,
    before_sha256: sha256(bn.parameters.jsCode),
    after_sha256: sha256(afterCode),
    jsCode: bn.parameters.jsCode,
  });
  markTouched(wfKey, nodeName);
}

function patchNodeJs(wfKey, id, nodeName, target, replacement) {
  const nd = candWfs[wfKey].nodes.find(n => n.name === nodeName);
  assert(nd && nd.parameters && typeof nd.parameters.jsCode === 'string', 'Missing code node ' + wfKey + ':' + nodeName);
  const next = replaceExact(nd.parameters.jsCode, target, replacement, id + ':' + nodeName);
  nd.parameters.jsCode = next;
  allAddedTexts.push(replacement);
  wfState[wfKey].ops.push({ id, workflow: wfKey, target: 'node', node: nodeName, node_id: nd.id, target_text: target, replacement });
  recordCodeRevert(wfKey, nodeName, next);
  diffSections.push(
    `### \`${wfKey}\` \`${nodeName}\` -- \`${id}\``,
    'Before:',
    '```js',
    target,
    '```',
    'After:',
    '```js',
    replacement,
    '```',
    ''
  );
}

function patchSwitchNumberOutputs(wfKey, id, nodeName, beforeCount, afterCount) {
  const nd = candWfs[wfKey].nodes.find(n => n.name === nodeName);
  const bnd = baseWfs[wfKey].nodes.find(n => n.name === nodeName);
  assert(nd && bnd && nd.parameters, 'Missing switch node ' + wfKey + ':' + nodeName);
  assert.strictEqual(nd.parameters.numberOutputs, beforeCount, id + ' numberOutputs mismatch on ' + nodeName);
  nd.parameters.numberOutputs = afterCount;
  wfState[wfKey].ops.push({
    id,
    workflow: wfKey,
    target: 'switch_numberOutputs',
    node: nodeName,
    node_id: nd.id,
    before: beforeCount,
    after: afterCount,
  });
  wfState[wfKey].revertParams.push({
    name: nodeName,
    id: bnd.id,
    path: 'numberOutputs',
    before: beforeCount,
    after: afterCount,
  });
  markTouched(wfKey, nodeName);
  diffSections.push(
    `### \`${wfKey}\` \`${nodeName}\` (\`parameters.numberOutputs\`) -- \`${id}\``,
    `- Before: \`${beforeCount}\``,
    `- After: \`${afterCount}\``,
    ''
  );
}

function patchHeaderParam(wfKey, id, nodeName, headerName, expectedBefore, newVal) {
  const nd = candWfs[wfKey].nodes.find(n => n.name === nodeName);
  const bnd = baseWfs[wfKey].nodes.find(n => n.name === nodeName);
  assert(nd && bnd && nd.parameters && nd.parameters.headerParameters && Array.isArray(nd.parameters.headerParameters.parameters));
  const entry = nd.parameters.headerParameters.parameters.find(p => p && p.name === headerName);
  assert(entry, 'Missing header ' + headerName + ' on ' + wfKey + ':' + nodeName);
  assert.strictEqual(entry.value, expectedBefore, id + ' header mismatch on ' + nodeName + '.' + headerName);
  entry.value = newVal;
  allAddedTexts.push(newVal);
  wfState[wfKey].ops.push({
    id,
    workflow: wfKey,
    target: 'header_param',
    node: nodeName,
    node_id: nd.id,
    header_name: headerName,
    before: expectedBefore,
    after: newVal,
  });
  wfState[wfKey].revertParams.push({
    name: nodeName,
    id: bnd.id,
    path: 'headerParameters.parameters.' + headerName,
    before: expectedBefore,
    after: newVal,
  });
  markTouched(wfKey, nodeName);
  diffSections.push(
    `### \`${wfKey}\` \`${nodeName}\` (\`header ${headerName}\`) -- \`${id}\``,
    'Before:',
    '```',
    expectedBefore,
    '```',
    'After:',
    '```',
    newVal,
    '```',
    ''
  );
}

function addHttpNodeAndConnections(wfKey, id, nodeObj, routeNodeName, routeOutIndex, mergeNodeName) {
  const cw = candWfs[wfKey];
  const bw = baseWfs[wfKey];
  assert(!cw.nodes.some(n => n.name === nodeObj.name), 'Node already exists: ' + nodeObj.name);
  assert(!cw.nodes.some(n => n.id === nodeObj.id), 'Node id collision: ' + nodeObj.id);
  const cloned = JSON.parse(JSON.stringify(nodeObj));
  cw.nodes.push(cloned);
  wfState[wfKey].addedNodes.push(cloned.name);
  markTouched(wfKey, cloned.name);
  allAddedTexts.push(JSON.stringify(cloned.parameters));

  // Record original connections before modifying
  if (wfState[wfKey].revertConnections[routeNodeName] === undefined) {
    wfState[wfKey].revertConnections[routeNodeName] = JSON.parse(JSON.stringify(bw.connections[routeNodeName] || null));
  }
  if (wfState[wfKey].revertConnections[cloned.name] === undefined) {
    wfState[wfKey].revertConnections[cloned.name] = JSON.parse(JSON.stringify(bw.connections[cloned.name] || null));
  }

  const rc = cw.connections[routeNodeName];
  assert(rc && Array.isArray(rc.main) && rc.main.length === routeOutIndex, 'Unexpected route outputs on ' + routeNodeName);
  rc.main.push([{ node: cloned.name, type: 'main', index: 0 }]);
  cw.connections[cloned.name] = { main: [[{ node: mergeNodeName, type: 'main', index: 0 }]] };

  wfState[wfKey].ops.push({
    id,
    workflow: wfKey,
    target: 'add_http_node_and_conn',
    node: cloned.name,
    node_id: cloned.id,
    node_def: cloned,
    route_node: routeNodeName,
    route_output_index: routeOutIndex,
    merge_node: mergeNodeName,
  });
  diffSections.push(
    `### \`${wfKey}\` + Node \`${cloned.name}\` (\`${cloned.id}\`) -- \`${id}\``,
    `- Wired from \`${routeNodeName}.main[${routeOutIndex}]\` -> \`${cloned.name}\` -> \`${mergeNodeName}\``,
    '```json',
    JSON.stringify(cloned, null, 2),
    '```',
    ''
  );
}

// ---------------------------------------------------------------------------
// 1. Main Shared Library (LIB[3860], LIB[3870]) + Panel/Salvage Tokens stubs (Bug G1 token tracking)
// ---------------------------------------------------------------------------
const candLibNode = candWfs.main.nodes.find(n => n.name === 'Shared Library');
const parts = libcore.splitLib(candLibNode.parameters.jsCode);
const baseLibSha16 = libcore.libSha16(parts.lines);
const baseMapSha16Engine = libcore.mapSha16(parts.map, 'engine');
assert.strictEqual(baseLibSha16, 'a490f053d12480af', 'Unexpected base Shared Library sha16: ' + baseLibSha16);
assert.deepStrictEqual(libcore.usersOfLine(parts.map, 3860), ['Panel Tokens'], 'Unexpected LIB[3860] users');
assert.deepStrictEqual(libcore.usersOfLine(parts.map, 3870), ['Panel Tokens'], 'Unexpected LIB[3870] users');

const LIB3860_FIND = ',"Enforcer Batch Primer":()=>$(\'Enforcer Batch Primer\'),"Enforcer Batch Rest Direct openai":()=>$(\'Enforcer Batch Rest Direct openai\'),"Enforcer Batch Rest Call openrouter":()=>$(\'Enforcer Batch Rest Call openrouter\'),"Close Batch Primer":()=>$(\'Close Batch Primer\'),"Close Batch Rest Direct openai":()=>$(\'Close Batch Rest Direct openai\'),"Close Batch Rest Call openrouter":()=>$(\'Close Batch Rest Call openrouter\'),';
const LIB3860_REPL = ',"Enforcer Batch Primer":()=>$(\'Enforcer Batch Primer\'),"Enforcer Batch Rest Direct openai":()=>$(\'Enforcer Batch Rest Direct openai\'),"Enforcer Batch Rest Direct grok":()=>$(\'Enforcer Batch Rest Direct grok\'),"Enforcer Batch Rest Call openrouter":()=>$(\'Enforcer Batch Rest Call openrouter\'),"Close Batch Primer":()=>$(\'Close Batch Primer\'),"Close Batch Rest Direct openai":()=>$(\'Close Batch Rest Direct openai\'),"Close Batch Rest Direct grok":()=>$(\'Close Batch Rest Direct grok\'),"Close Batch Rest Call openrouter":()=>$(\'Close Batch Rest Call openrouter\'),';
parts.lines[3860] = replaceExact(parts.lines[3860], LIB3860_FIND, LIB3860_REPL, 'R28-SL-3860');
allAddedTexts.push(LIB3860_REPL);
wfState.main.ops.push({ id: 'R28-SL-3860', workflow: 'main', target: 'lib', lib_index: 3860, find: LIB3860_FIND, replace: LIB3860_REPL });

const LIB3870_FIND = ',()=>$(\'Enforcer Batch Primer\'),()=>$(\'Enforcer Batch Rest Direct openai\'),()=>$(\'Enforcer Batch Rest Call openrouter\'),()=>$(\'Close Batch Primer\'),()=>$(\'Close Batch Rest Direct openai\'),()=>$(\'Close Batch Rest Call openrouter\'),';
const LIB3870_REPL = ',()=>$(\'Enforcer Batch Primer\'),()=>$(\'Enforcer Batch Rest Direct openai\'),()=>$(\'Enforcer Batch Rest Direct grok\'),()=>$(\'Enforcer Batch Rest Call openrouter\'),()=>$(\'Close Batch Primer\'),()=>$(\'Close Batch Rest Direct openai\'),()=>$(\'Close Batch Rest Direct grok\'),()=>$(\'Close Batch Rest Call openrouter\'),';
parts.lines[3870] = replaceExact(parts.lines[3870], LIB3870_FIND, LIB3870_REPL, 'R28-SL-3870');
allAddedTexts.push(LIB3870_REPL);
wfState.main.ops.push({ id: 'R28-SL-3870', workflow: 'main', target: 'lib', lib_index: 3870, find: LIB3870_FIND, replace: LIB3870_REPL });

const mapNChanged = {};
for (const k of Object.keys(parts.map)) {
  const rebuilt = libcore.rebuild(parts.lines, parts.map[k]);
  if (rebuilt.length !== parts.map[k].n) {
    mapNChanged[k] = { old: parts.map[k].n, new: rebuilt.length };
    parts.map[k].n = rebuilt.length;
  }
}
assert.deepStrictEqual(Object.keys(mapNChanged), ['Panel Tokens'], 'Unexpected MAP sizes changed: ' + Object.keys(mapNChanged).join(', '));
const newLibSha16 = libcore.libSha16(parts.lines);
const newMapSha16Engine = libcore.mapSha16(parts.map, 'engine');
const hdrRe = /library sha [0-9a-f]{16}, \d+ lines/;
assert(hdrRe.test(parts.header), 'Shared Library header sha missing');
parts.header = parts.header.replace(hdrRe, 'library sha ' + newLibSha16 + ', ' + parts.lines.length + ' lines');
parts.tail = libcore.buildIdx(parts.lines, parts.map).tail;
assert.strictEqual(libcore.verifyIdx(parts).ok, true, 'verifyIdx failed');
candLibNode.parameters.jsCode = libcore.joinLib(parts);
recordCodeRevert('main', 'Shared Library', candLibNode.parameters.jsCode);

diffSections.push(
  '### `main` `Shared Library` (`LIB[3860]`, `LIB[3870]` -- `Panel Tokens` / `Salvage Tokens`) -- `R28-SL-3860` / `R28-SL-3870`',
  'Before (`LIB[3860]`): `' + LIB3860_FIND + '`',
  'After (`LIB[3860]`): `' + LIB3860_REPL + '`',
  'Before (`LIB[3870]`): `' + LIB3870_FIND + '`',
  'After (`LIB[3870]`): `' + LIB3870_REPL + '`',
  ''
);

const TOK_REF_FIND = ';$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Call openrouter");';
const TOK_REF_REPL = ';$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Call openrouter");';
patchNodeJs('main', 'R28-PANEL-TOK-REF', 'Panel Tokens', TOK_REF_FIND, TOK_REF_REPL);
patchNodeJs('main', 'R28-SALVAGE-TOK-REF', 'Salvage Tokens', TOK_REF_FIND, TOK_REF_REPL);

// ---------------------------------------------------------------------------
// 2. Main Bug G1 ops: Enforcer Batch & Close Batch direct Grok Rest routing
// ---------------------------------------------------------------------------
patchNodeJs(
  'main', 'R28-ENF-SPLIT', 'Enforcer Batch Split',
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');",
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':'openai'));"
);

patchNodeJs(
  'main', 'R28-ENF-REST-PREP', 'Enforcer Batch Rest Prep',
  [
    "for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');",
    " const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n'),
  [
    "for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');",
    " const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " else if(fam==='grok'){const dm=md.replace(/^x-ai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n')
);

patchSwitchNumberOutputs('main', 'R28-ENF-ROUTE-N', 'Enforcer Batch Rest Route', 2, 3);
addHttpNodeAndConnections(
  'main', 'R28-ENF-ADD-GROK',
  {
    id: 'c8e2a101-7f4d-4b8c-9e1a-28e001000001',
    name: 'Enforcer Batch Rest Direct grok',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    onError: 'continueRegularOutput',
    position: [14488, 676],
    parameters: {
      method: 'POST',
      url: 'https://api.x.ai/v1/chat/completions',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendHeaders: true,
      specifyHeaders: 'keypair',
      headerParameters: {
        parameters: [
          {
            name: 'x-grok-conv-id',
            value: '={{ $json.cache_key || ("odv1-" + $execution.id) }}',
          },
        ],
      },
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ $json.req_body }}',
      options: { timeout: 900000 },
    },
    credentials: {
      httpHeaderAuth: { id: '2bQmRJpPY4najNac', name: 'Grok API Key' },
    },
  },
  'Enforcer Batch Rest Route', 2, 'Enforcer Group Batch Call openrouter'
);

patchNodeJs(
  'main', 'R28-ENF-MERGE', 'Enforcer Group Batch Call openrouter',
  [
    "const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));",
    'let rOa = [], rOr = [];',
    "try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    'const rRest = rOa.length ? rOa : rOr;',
    'let primerIdx = 0;',
    "try { const sp = $('Enforcer Batch Split').first().json; if (sp && Number.isInteger(sp.idx) && sp.idx >= 0) primerIdx = sp.idx; } catch (e) { primerIdx = 0; }",
    'let restPrep = [];',
    "try { if ($('Enforcer Batch Rest Prep').isExecuted) restPrep = $('Enforcer Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }",
    'if (!restPrep.length) return p0.concat(rRest);',
    'const maxIdx = Math.max(primerIdx, ...restPrep.map(x => (x && Number.isInteger(x.idx)) ? x.idx : 0));',
    'const ordered = new Array(maxIdx + 1);',
    'if (p0.length) ordered[primerIdx] = p0[0];',
    'for (let ri = 0; ri < rRest.length; ri++) {',
    '  const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (ri < primerIdx ? ri : ri + 1);',
    '  ordered[ti] = rRest[ri];',
    '}',
  ].join('\n'),
  [
    "const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));",
    'let rOa = [], rOr = [], rGk = [];',
    "try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    "try { if ($('Enforcer Batch Rest Direct grok').isExecuted) rGk = $('Enforcer Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }",
    'const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0)) > 1;',
    'const rRest = rOa.length ? rOa : (rGk.length ? rGk : rOr);',
    'let primerIdx = 0;',
    "try { const sp = $('Enforcer Batch Split').first().json; if (sp && Number.isInteger(sp.idx) && sp.idx >= 0) primerIdx = sp.idx; } catch (e) { primerIdx = 0; }",
    'let restPrep = [];',
    "try { if ($('Enforcer Batch Rest Prep').isExecuted) restPrep = $('Enforcer Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }",
    'if (!restPrep.length) return p0.concat(rRest);',
    'const maxIdx = Math.max(primerIdx, ...restPrep.map(x => (x && Number.isInteger(x.idx)) ? x.idx : 0));',
    'const ordered = new Array(maxIdx + 1);',
    'if (p0.length) ordered[primerIdx] = p0[0];',
    'if (multiBranch) {',
    '  let oaI = 0, orI = 0, gkI = 0;',
    '  for (let ri = 0; ri < restPrep.length; ri++) {',
    '    const rp = restPrep[ri];',
    '    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (ri < primerIdx ? ri : ri + 1);',
    '    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : rOr[orI++]);',
    '    if (item !== undefined) ordered[ti] = item;',
    '  }',
    '} else {',
    '  for (let ri = 0; ri < rRest.length; ri++) {',
    '    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (ri < primerIdx ? ri : ri + 1);',
    '    ordered[ti] = rRest[ri];',
    '  }',
    '}',
  ].join('\n')
);

patchNodeJs(
  'main', 'R28-CLOSE-SPLIT', 'Close Batch Split',
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');",
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));"
);

patchNodeJs(
  'main', 'R28-CLOSE-REST-PREP', 'Close Batch Rest Prep',
  [
    "for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');",
    ' const ck=RT+closeSuffix(it);',
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n'),
  [
    "for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');",
    ' const ck=RT+closeSuffix(it);',
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " else if(fam==='grok'){const dm=md.replace(/^x-ai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n')
);

patchSwitchNumberOutputs('main', 'R28-CLOSE-ROUTE-N', 'Close Batch Rest Route', 2, 3);
addHttpNodeAndConnections(
  'main', 'R28-CLOSE-ADD-GROK',
  {
    id: 'c8e2a102-7f4d-4b8c-9e1a-28e001000002',
    name: 'Close Batch Rest Direct grok',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    onError: 'continueRegularOutput',
    position: [8776, 484],
    parameters: {
      method: 'POST',
      url: 'https://api.x.ai/v1/chat/completions',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendHeaders: true,
      specifyHeaders: 'keypair',
      headerParameters: {
        parameters: [
          {
            name: 'x-grok-conv-id',
            value: '={{ $json.cache_key || ("odv1-" + $execution.id) }}',
          },
        ],
      },
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ $json.req_body }}',
      options: { timeout: 900000 },
    },
    credentials: {
      httpHeaderAuth: { id: '2bQmRJpPY4najNac', name: 'Grok API Key' },
    },
  },
  'Close Batch Rest Route', 2, 'Close Group Batch Call openrouter'
);

patchNodeJs(
  'main', 'R28-CLOSE-MERGE', 'Close Group Batch Call openrouter',
  [
    "const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));",
    'let rOa = [], rOr = [];',
    "try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    'const rRest = rOa.length ? rOa : rOr;',
    'let splitItems = [];',
    "try { if ($('Close Batch Split').isExecuted) splitItems = $('Close Batch Split').all().map(x => x.json); } catch (e) { splitItems = []; }",
    'let restPrep = [];',
    "try { if ($('Close Batch Rest Prep').isExecuted) restPrep = $('Close Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }",
    'let totalBuild = 0;',
    "try { if ($('Close Group Batch Build').isExecuted) totalBuild = $('Close Group Batch Build').all().map(x => x.json).filter(x => x && x.bt_skip !== true).length; } catch (e) { totalBuild = 0; }",
    'const maxIdx = Math.max(',
    '  totalBuild - 1,',
    '  splitItems.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),',
    '  restPrep.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),',
    '  (pList.length + rRest.length) - 1',
    ');',
    'if (maxIdx < 0) return [];',
    'const ordered = new Array(maxIdx + 1).fill(null);',
    'for (let pi = 0; pi < pList.length; pi++) {',
    '  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;',
    '  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];',
    '}',
    'for (let ri = 0; ri < rRest.length; ri++) {',
    '  const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (splitItems.length + ri);',
    '  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = rRest[ri];',
    '}',
  ].join('\n'),
  [
    "const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));",
    'let rOa = [], rOr = [], rGk = [];',
    "try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    "try { if ($('Close Batch Rest Direct grok').isExecuted) rGk = $('Close Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }",
    'const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0)) > 1;',
    'const rRest = rOa.length ? rOa : (rGk.length ? rGk : rOr);',
    'let splitItems = [];',
    "try { if ($('Close Batch Split').isExecuted) splitItems = $('Close Batch Split').all().map(x => x.json); } catch (e) { splitItems = []; }",
    'let restPrep = [];',
    "try { if ($('Close Batch Rest Prep').isExecuted) restPrep = $('Close Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }",
    'let totalBuild = 0;',
    "try { if ($('Close Group Batch Build').isExecuted) totalBuild = $('Close Group Batch Build').all().map(x => x.json).filter(x => x && x.bt_skip !== true).length; } catch (e) { totalBuild = 0; }",
    'const maxIdx = Math.max(',
    '  totalBuild - 1,',
    '  splitItems.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),',
    '  restPrep.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),',
    '  (pList.length + rOa.length + rOr.length + rGk.length) - 1',
    ');',
    'if (maxIdx < 0) return [];',
    'const ordered = new Array(maxIdx + 1).fill(null);',
    'for (let pi = 0; pi < pList.length; pi++) {',
    '  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;',
    '  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];',
    '}',
    'if (multiBranch) {',
    '  let oaI = 0, orI = 0, gkI = 0;',
    '  for (let ri = 0; ri < restPrep.length; ri++) {',
    '    const rp = restPrep[ri];',
    '    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (splitItems.length + ri);',
    '    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : rOr[orI++]);',
    '    if (item !== undefined && ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = item;',
    '  }',
    '} else {',
    '  for (let ri = 0; ri < rRest.length; ri++) {',
    '    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (splitItems.length + ri);',
    '    if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = rRest[ri];',
    '  }',
    '}',
  ].join('\n')
);

// ---------------------------------------------------------------------------
// 3. Bug G2 across all 4 sibling workflows (ppj, direct, early_alt, cure)
// ---------------------------------------------------------------------------
patchNodeJs(
  'ppj', 'R28-PPJ-CONV-ID', 'Prepare PPJ Request',
  [
    '      route_idx,',
    "      conv_id: q.conv_id || '',",
    '      req_body: res.req_body,',
  ].join('\n'),
  [
    '      route_idx,',
    "      conv_id: res.fam === 'grok' ? String(cacheKey || q.conv_id || '') : (q.conv_id || ''),",
    '      req_body: res.req_body,',
  ].join('\n')
);
patchHeaderParam(
  'ppj', 'R28-PPJ-GROK-HDR', 'Call grok', 'x-grok-conv-id',
  "={{ $('Panel Judge Call').first().json.body.conv_id || $json.conv_id || '' }}",
  "={{ $json.conv_id || $('Panel Judge Call').first().json.body.conv_id || '' }}"
);

patchNodeJs(
  'direct', 'R28-DIRECT-CONV-ID', 'Prepare Direct Request',
  [
    '      route_idx: ORDER.indexOf(res.fam),',
    "      conv_id: String(j.conv_id || ''),",
    "      stage: String(j.stage || ''),",
  ].join('\n'),
  [
    '      route_idx: ORDER.indexOf(res.fam),',
    "      conv_id: res.fam === 'grok' ? String(j.cache_key || j.conv_id || '') : String(j.conv_id || ''),",
    "      stage: String(j.stage || ''),",
  ].join('\n')
);

patchNodeJs(
  'early_alt', 'R28-EARLY-ALT-CONV-ID', 'Prepare Early Alt Request',
  [
    '      route_idx,',
    '      conv_id: convId,',
    '      req_body: res.req_body,',
  ].join('\n'),
  [
    '      route_idx,',
    "      conv_id: res.fam === 'grok' ? String(cacheKey || convId || '') : convId,",
    '      req_body: res.req_body,',
  ].join('\n')
);

patchNodeJs(
  'cure', 'R28-CURE-CONV-ID', 'Prepare Cure Request',
  [
    "  const convId = 'odv1-' + String(raw.parent_exec || '');",
    '  const res = sanitizeRequest({',
    '    fam,',
    '    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,',
    '    body: raw.body,',
    "    cache_key: runToken + ':' + scope + ':' + seat,",
    '    conv_id: convId,',
    "    stage: itemObj.fum ? 'fum' : 'cure'",
    '  });',
    '  return {',
    '    json: {',
    '      route_idx: r,',
    '      fam: res.fam,',
    '      model: res.model,',
    '      conv_id: convId,',
    '      req_body: res.req_body,',
  ].join('\n'),
  [
    "  const convId = 'odv1-' + String(raw.parent_exec || '');",
    "  const cacheKey = runToken + ':' + scope + ':' + seat;",
    '  const res = sanitizeRequest({',
    '    fam,',
    '    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,',
    '    body: raw.body,',
    '    cache_key: cacheKey,',
    '    conv_id: convId,',
    "    stage: itemObj.fum ? 'fum' : 'cure'",
    '  });',
    '  return {',
    '    json: {',
    '      route_idx: r,',
    '      fam: res.fam,',
    '      model: res.model,',
    "      conv_id: res.fam === 'grok' ? String(cacheKey || convId || '') : convId,",
    '      req_body: res.req_body,',
  ].join('\n')
);

// ---------------------------------------------------------------------------
// 4. Verify guardrails, VM compile, byte-identical sibling helper, write artifacts & verify round-trips
// ---------------------------------------------------------------------------
const guardrails = checkGuardrails(allAddedTexts.join('\n'));
for (const [k, v] of Object.entries(guardrails)) {
  assert.strictEqual(v, 0, 'Guardrail failed: ' + k + '=' + v);
}

// Verify 100% byte-identical shared helper (L1..L530 before ORDER/CURE_MAP) across all 4 sibling Prepare nodes
const SIBLING_PREP = {
  ppj: 'Prepare PPJ Request',
  direct: 'Prepare Direct Request',
  early_alt: 'Prepare Early Alt Request',
  cure: 'Prepare Cure Request',
};
const siblingHelpers = Object.entries(SIBLING_PREP).map(([k, nm]) => {
  const code = candWfs[k].nodes.find(n => n.name === nm).parameters.jsCode;
  const splitAt = code.search(/\nconst (?:PPJ_ORDER|ORDER|EA_ORDER|CURE_MAP)\b/);
  assert(splitAt > 0, 'Missing order marker on ' + nm);
  return { k, helper: code.slice(0, splitAt), sha256: sha256(code.slice(0, splitAt)) };
});
for (let i = 1; i < siblingHelpers.length; i++) {
  assert.strictEqual(siblingHelpers[i].helper, siblingHelpers[0].helper, 'Sibling helper diverged on ' + siblingHelpers[i].k);
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
for (const k of WF_KEYS) {
  for (const n of candWfs[k].nodes) {
    if (n.name === 'Shared Library') continue;
    if (n.parameters && typeof n.parameters.jsCode === 'string') {
      new AsyncFunction(n.parameters.jsCode);
    }
  }
}

function applyRevertObj(candWf, revObj) {
  const rev = JSON.parse(JSON.stringify(candWf));
  const addedSet = new Set(revObj.added_nodes || []);
  if (addedSet.size) {
    rev.nodes = rev.nodes.filter(n => !addedSet.has(n.name));
  }
  for (const [ck, cv] of Object.entries(revObj.connections || {})) {
    if (cv === null) delete rev.connections[ck];
    else rev.connections[ck] = JSON.parse(JSON.stringify(cv));
  }
  for (const rn of (revObj.nodes || [])) {
    const nd = rev.nodes.find(n => n.name === rn.name);
    assert(nd, 'Revert missing node ' + rn.name);
    assert.strictEqual(sha256(nd.parameters.jsCode), rn.after_sha256);
    nd.parameters.jsCode = rn.jsCode;
  }
  for (const pr of (revObj.params || [])) {
    const nd = rev.nodes.find(n => n.name === pr.name);
    assert(nd, 'Revert missing param node ' + pr.name);
    if (pr.path === 'numberOutputs') {
      assert.strictEqual(nd.parameters.numberOutputs, pr.after);
      nd.parameters.numberOutputs = pr.before;
    } else if (pr.path.startsWith('headerParameters.parameters.')) {
      const hName = pr.path.slice('headerParameters.parameters.'.length);
      const entry = nd.parameters.headerParameters.parameters.find(p => p && p.name === hName);
      assert(entry && entry.value === pr.after);
      entry.value = pr.before;
    } else {
      throw new Error('Unknown revert param path ' + pr.path);
    }
  }
  return rev;
}

const generatedFiles = {};
const manifestWorkflows = {};
const fileNames = {
  main: ['wf_main_rev28_candidate.json', 'patch_rev28_main.json', 'revert_main_rev28.json'],
  ppj: ['wf_ppj_rev28_candidate.json', 'patch_rev28_ppj.json', 'revert_ppj_rev28.json'],
  direct: ['wf_direct_rev28_candidate.json', 'patch_rev28_direct.json', 'revert_direct_rev28.json'],
  early_alt: ['wf_early_alt_rev28_candidate.json', 'patch_rev28_early_alt.json', 'revert_early_alt_rev28.json'],
  cure: ['wf_cure_rev28_candidate.json', 'patch_rev28_cure.json', 'revert_cure_rev28.json'],
};

for (const k of WF_KEYS) {
  const st = wfState[k];
  const [candFile, patchFile, revertFile] = fileNames[k];
  const cc = canonMd5(candWfs[k]);

  const revertObj = {
    package: 'REVISION 28 (REV28-GROK-CACHING-FIX)',
    workflow: k,
    reverts_to: {
      path: BASES[k].rel,
      id: BASES[k].id,
      versionId: baseWfs[k].versionId,
      canon_md5: baseCanons[k].md5,
      canon_bytes: baseCanons[k].bytes,
    },
    added_nodes: st.addedNodes,
    connections: st.revertConnections,
    nodes: Array.from(st.revertNodes.values()),
    params: st.revertParams,
  };

  // Verify exact byte-for-byte revert round-trip
  const revWf = applyRevertObj(candWfs[k], revertObj);
  const rc = canonMd5(revWf);
  assert.strictEqual(rc.md5, baseCanons[k].md5, 'Revert canon_md5 mismatch on ' + k);
  assert.strictEqual(rc.bytes, baseCanons[k].bytes, 'Revert canon_bytes mismatch on ' + k);
  assert.strictEqual(pyJsonDumps(revWf), pyJsonDumps(baseWfs[k]), 'Full workflow canonical revert mismatch on ' + k);

  // Per-node canonical parameter hashes (NOTE 1 parity, covering added HTTP nodes + modified code/http/switch nodes)
  const nodeHashes = {};
  for (const nm of st.touchedNames) {
    const bn = baseWfs[k].nodes.find(n => n.name === nm) || null;
    const cn = candWfs[k].nodes.find(n => n.name === nm);
    assert(cn, 'Missing candidate node ' + k + ':' + nm);
    nodeHashes[nm] = {
      id: cn.id,
      type: cn.type,
      added: !bn,
      before_sha256: bn ? sha256(pyJsonDumps(bn.parameters)) : null,
      after_sha256: sha256(pyJsonDumps(cn.parameters)),
      ...(cn.parameters.jsCode !== undefined ? {
        before_js_sha256: bn ? sha256(bn.parameters.jsCode) : null,
        after_js_sha256: sha256(cn.parameters.jsCode),
        before_js_len: bn ? bn.parameters.jsCode.length : 0,
        after_js_len: cn.parameters.jsCode.length,
      } : {}),
    };
  }

  const candStr = JSON.stringify(candWfs[k], null, 2);
  const patchStr = JSON.stringify({
    package: 'REVISION 28 (REV28-GROK-CACHING-FIX)',
    workflow: k,
    base: {
      path: BASES[k].rel,
      id: BASES[k].id,
      versionId: baseWfs[k].versionId,
      canon_md5: baseCanons[k].md5,
      canon_bytes: baseCanons[k].bytes,
    },
    target: { canon_md5: cc.md5, canon_bytes: cc.bytes },
    ops: st.ops,
  }, null, 2);
  const revertStr = JSON.stringify(revertObj, null, 2);

  fs.writeFileSync(path.join(OUT_DIR, candFile), candStr, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, patchFile), patchStr, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, revertFile), revertStr, 'utf8');

  generatedFiles[candFile] = { bytes: Buffer.byteLength(candStr, 'utf8'), sha256_16: sha256_16(candStr) };
  generatedFiles[patchFile] = { bytes: Buffer.byteLength(patchStr, 'utf8'), sha256_16: sha256_16(patchStr) };
  generatedFiles[revertFile] = { bytes: Buffer.byteLength(revertStr, 'utf8'), sha256_16: sha256_16(revertStr) };

  manifestWorkflows[k] = {
    id: BASES[k].id,
    base_path: BASES[k].rel,
    base_versionId: baseWfs[k].versionId,
    base_canon_md5: baseCanons[k].md5,
    base_canon_bytes: baseCanons[k].bytes,
    cand_canon_md5: cc.md5,
    cand_canon_bytes: cc.bytes,
    ops_count: st.ops.length,
    nodes_modified: st.touchedNames,
    nodes_added: st.addedNodes,
    node_hashes: nodeHashes,
    revert_exact_match: true,
  };
}

// Verify unpack_lib on generated Main + untouched live Child
const uMain = unpack(path.join(OUT_DIR, 'wf_main_rev28_candidate.json'), null);
assert(uMain.report.ok, 'Main unpack_lib failed: ' + JSON.stringify(uMain.report.failures));
const uChild = unpack(path.join(OUT_DIR, BASES.child_ref.rel ? path.relative(OUT_DIR, path.join(ROOT, BASES.child_ref.rel)) : ''), null, { libFrom: path.join(OUT_DIR, 'wf_main_rev28_candidate.json') });
assert(uChild.report.ok, 'Child unpack_lib failed: ' + JSON.stringify(uChild.report.failures));

const s1Text = diffSections.join('\n');
fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), s1Text, 'utf8');
generatedFiles['s1_verbatim_diffs.md'] = { bytes: Buffer.byteLength(s1Text, 'utf8'), sha256_16: sha256_16(s1Text) };

const manifest = {
  package: 'REVISION 28 (REV28-GROK-CACHING-FIX)',
  strictly_offline: true,
  scope: 'Bug G1 (Enforcer Batch Rest Route & Close Batch Rest Route add 3rd output for RS.enforcer.fam === grok -> Enforcer Batch Rest Direct grok & Close Batch Rest Direct grok targeting https://api.x.ai/v1/chat/completions with Grok API Key 2bQmRJpPY4najNac, model ^x-ai/ stripped, header x-grok-conv-id = $json.cache_key, clean {role, content} messages, exact index reconstruction, and Panel/Salvage Tokens + Shared Library LIB[3860]/[3870] tracking), Bug G2 (set output conv_id to String(cacheKey || convId) when res.fam === grok in all 4 sibling Prepare * Request nodes + fix Call grok x-grok-conv-id expression in wf_ppj so scoped $json.conv_id takes precedence over raw Panel Judge Call body.conv_id; preserve clean {role, content} messages on api.x.ai and keep reasoning_details forwarding strictly on openrouter). Child untouched.',
  main_changed: true,
  ppj_changed: true,
  direct_changed: true,
  early_alt_changed: true,
  cure_changed: true,
  child_changed: false,
  child_ref: {
    id: BASES.child_ref.id,
    base_path: BASES.child_ref.rel,
    versionId: baseWfs.child_ref.versionId,
    canon_md5: baseCanons.child_ref.md5,
    canon_bytes: baseCanons.child_ref.bytes,
  },
  shared_library_changed: true,
  shared_library: {
    base_sha16: baseLibSha16,
    new_sha16: newLibSha16,
    base_map_sha16_engine: baseMapSha16Engine,
    new_map_sha16_engine: newMapSha16Engine,
    lines_count: parts.lines.length,
    lines_changed: [3860, 3870],
    map_n_changed: mapNChanged,
    idx_verified: true,
    main_unpack_ok: uMain.report.ok,
    main_stub_nodes: Object.keys(uMain.report.stubs).length,
    child_unpack_ok: uChild.report.ok,
    child_stub_nodes: Object.keys(uChild.report.stubs).length,
  },
  sibling_helper: {
    sha256: siblingHelpers[0].sha256,
    len: siblingHelpers[0].helper.length,
    byte_identical_across: Object.keys(SIBLING_PREP),
  },
  guardrails,
  workflows: manifestWorkflows,
  files: generatedFiles,
};

fs.writeFileSync(path.join(OUT_DIR, 'manifest_rev28_grok_caching.json'), JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  shared_library: {
    base_sha16: baseLibSha16,
    new_sha16: newLibSha16,
    lines: parts.lines.length,
    map_n_changed: mapNChanged,
    main_stubs: Object.keys(uMain.report.stubs).length,
    child_stubs: Object.keys(uChild.report.stubs).length,
  },
  sibling_helper: manifest.sibling_helper,
  guardrails,
  workflows: Object.fromEntries(WF_KEYS.map(k => [k, {
    base: manifestWorkflows[k].base_canon_md5,
    cand: manifestWorkflows[k].cand_canon_md5,
    ops: manifestWorkflows[k].ops_count,
    nodes_modified: manifestWorkflows[k].nodes_modified,
    nodes_added: manifestWorkflows[k].nodes_added,
  }])),
}, null, 2));
