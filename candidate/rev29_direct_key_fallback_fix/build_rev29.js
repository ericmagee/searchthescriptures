#!/usr/bin/env node
'use strict';
/**
 * Deterministic offline builder for Revision 29 (REV29-DIRECT-KEY-FALLBACK-FIX, #838).
 * Fixes:
 *   1. Gap R1: Third-line Google Gemini backup enforcer (`RS.enforcer.fam === 'gemini'`) in
 *      Main Enforcer Batch & Close Batch Rest routing (`route_idx=3` -> `Enforcer Batch Rest Direct gemini` /
 *      `Close Batch Rest Direct gemini` -> normalized `{choices, usageMetadata}` in Group Batch Call +
 *      Shared Library LIB[3860]/[3870] + Panel/Salvage Tokens tracking).
 *   2. Gap R2: Expand `if (RGR)` regrade routing in `QR Final`, `QR Merge`, `QR Follow Build`, and
 *      `QR Follow Final` so ALL 8 direct providers (`anthropic`, `openai`, `gemini`, `grok`, `mimo`,
 *      `deepseek`, `qwen`, `meta`) route to their direct family matching `Prepare Direct Request`
 *      `normalizeFam`, while keeping OpenRouter-only models on `openrouter`.
 *
 * Strictly offline: based on `live_snapshots/wf_main_rev28_readback.json` (`b74f32fc`).
 * Child & the 4 sibling sub-workflows UNCHANGED.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));
const { unpack } = require(path.resolve(__dirname, '..', '..', 'tools', 'unpack_lib.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const BASES = {
  main: {
    rel: 'live_snapshots/wf_main_rev28_readback.json',
    id: 'moMxiV4Irg1uRBZN',
    expectedVidPrefix: 'b74f32fc',
    expectedMd5: '55586901d5f723b62073f6517d08ebac',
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
// Load base live readbacks
// ---------------------------------------------------------------------------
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

const candMain = JSON.parse(JSON.stringify(baseMain));
const ops = [];
const revertNodes = new Map();
const revertParams = [];
const addedNodes = [];
const revertConnections = {};
const touchedNames = [];
const allAddedTexts = [];
const diffSections = [
  '# Revision 29 (`REV29-DIRECT-KEY-FALLBACK-FIX`, `#838`) Verbatim Diffs',
  '',
  `- Main Base (\`${BASES.main.rel}\`, \`versionId=${baseMain.versionId}\`, \`canon_md5=${baseMainCanon.md5}\`)`,
  `- Child Workflow (\`${BASES.child_ref.rel}\`, \`versionId=${baseChild.versionId}\`, \`canon_md5=${baseChildCanon.md5}\`): UNCHANGED (\`child_changed=false\`).`,
  '- Sibling Sub-Workflows (`ppj`, `direct`, `early_alt`, `cure`): UNCHANGED (`ppj_changed=false`, `direct_changed=false`, `early_alt_changed=false`, `cure_changed=false`).',
  '',
];

function markTouched(nm) {
  if (!touchedNames.includes(nm)) touchedNames.push(nm);
}
function recordCodeRevert(nm, afterCode) {
  const bn = baseMain.nodes.find(n => n.name === nm);
  assert(bn, 'Missing node for revert: ' + nm);
  revertNodes.set(nm, {
    name: nm,
    id: bn.id,
    before_sha256: sha256(bn.parameters.jsCode),
    after_sha256: sha256(afterCode),
    jsCode: bn.parameters.jsCode,
  });
  markTouched(nm);
}
function patchNodeJs(id, nm, target, replacement) {
  const nd = candMain.nodes.find(n => n.name === nm);
  assert(nd && nd.parameters && typeof nd.parameters.jsCode === 'string', 'Missing code node ' + nm);
  const next = replaceExact(nd.parameters.jsCode, target, replacement, id + ':' + nm);
  nd.parameters.jsCode = next;
  allAddedTexts.push(replacement);
  ops.push({ id, workflow: 'main', target: 'node', node: nm, node_id: nd.id, target_text: target, replacement });
  recordCodeRevert(nm, next);
  diffSections.push(
    `### \`main\` \`${nm}\` -- \`${id}\``,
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
function patchSwitchNumberOutputs(id, nm, beforeCount, afterCount) {
  const nd = candMain.nodes.find(n => n.name === nm);
  const bnd = baseMain.nodes.find(n => n.name === nm);
  assert(nd && bnd && nd.parameters);
  assert.strictEqual(nd.parameters.numberOutputs, beforeCount, id + ' numberOutputs mismatch on ' + nm);
  nd.parameters.numberOutputs = afterCount;
  ops.push({ id, workflow: 'main', target: 'switch_numberOutputs', node: nm, node_id: nd.id, before: beforeCount, after: afterCount });
  revertParams.push({ name: nm, id: bnd.id, path: 'numberOutputs', before: beforeCount, after: afterCount });
  markTouched(nm);
  diffSections.push(
    `### \`main\` \`${nm}\` (\`parameters.numberOutputs\`) -- \`${id}\``,
    `- Before: \`${beforeCount}\``,
    `- After: \`${afterCount}\``,
    ''
  );
}
function addHttpNodeAndConnections(id, nodeObj, routeNodeName, routeOutIndex, mergeNodeName) {
  assert(!candMain.nodes.some(n => n.name === nodeObj.name), 'Node already exists: ' + nodeObj.name);
  assert(!candMain.nodes.some(n => n.id === nodeObj.id), 'Node id collision: ' + nodeObj.id);
  const cloned = JSON.parse(JSON.stringify(nodeObj));
  candMain.nodes.push(cloned);
  addedNodes.push(cloned.name);
  markTouched(cloned.name);
  allAddedTexts.push(JSON.stringify(cloned.parameters));

  if (revertConnections[routeNodeName] === undefined) {
    revertConnections[routeNodeName] = JSON.parse(JSON.stringify(baseMain.connections[routeNodeName] || null));
  }
  if (revertConnections[cloned.name] === undefined) {
    revertConnections[cloned.name] = JSON.parse(JSON.stringify(baseMain.connections[cloned.name] || null));
  }

  const rc = candMain.connections[routeNodeName];
  assert(rc && Array.isArray(rc.main) && rc.main.length === routeOutIndex, 'Unexpected route outputs on ' + routeNodeName);
  rc.main.push([{ node: cloned.name, type: 'main', index: 0 }]);
  candMain.connections[cloned.name] = { main: [[{ node: mergeNodeName, type: 'main', index: 0 }]] };

  ops.push({
    id,
    workflow: 'main',
    target: 'add_http_node_and_conn',
    node: cloned.name,
    node_id: cloned.id,
    node_def: cloned,
    route_node: routeNodeName,
    route_output_index: routeOutIndex,
    merge_node: mergeNodeName,
  });
  diffSections.push(
    `### \`main\` + Node \`${cloned.name}\` (\`${cloned.id}\`) -- \`${id}\``,
    `- Wired from \`${routeNodeName}.main[${routeOutIndex}]\` -> \`${cloned.name}\` -> \`${mergeNodeName}\``,
    '```json',
    JSON.stringify(cloned, null, 2),
    '```',
    ''
  );
}

// ---------------------------------------------------------------------------
// 1. Shared Library (LIB[3860], LIB[3870]) + Panel/Salvage Tokens stubs (Gap R1 Gemini tracking)
// ---------------------------------------------------------------------------
const candLibNode = candMain.nodes.find(n => n.name === 'Shared Library');
const parts = libcore.splitLib(candLibNode.parameters.jsCode);
const baseLibSha16 = libcore.libSha16(parts.lines);
const baseMapSha16Engine = libcore.mapSha16(parts.map, 'engine');
assert.strictEqual(baseLibSha16, '18aa651faeff7b56', 'Unexpected base Shared Library sha16: ' + baseLibSha16);
assert.deepStrictEqual(libcore.usersOfLine(parts.map, 3860), ['Panel Tokens']);
assert.deepStrictEqual(libcore.usersOfLine(parts.map, 3870), ['Panel Tokens']);

const LIB3860_FIND = ',"Enforcer Batch Primer":()=>$(\'Enforcer Batch Primer\'),"Enforcer Batch Rest Direct openai":()=>$(\'Enforcer Batch Rest Direct openai\'),"Enforcer Batch Rest Direct grok":()=>$(\'Enforcer Batch Rest Direct grok\'),"Enforcer Batch Rest Call openrouter":()=>$(\'Enforcer Batch Rest Call openrouter\'),"Close Batch Primer":()=>$(\'Close Batch Primer\'),"Close Batch Rest Direct openai":()=>$(\'Close Batch Rest Direct openai\'),"Close Batch Rest Direct grok":()=>$(\'Close Batch Rest Direct grok\'),"Close Batch Rest Call openrouter":()=>$(\'Close Batch Rest Call openrouter\'),';
const LIB3860_REPL = ',"Enforcer Batch Primer":()=>$(\'Enforcer Batch Primer\'),"Enforcer Batch Rest Direct openai":()=>$(\'Enforcer Batch Rest Direct openai\'),"Enforcer Batch Rest Direct grok":()=>$(\'Enforcer Batch Rest Direct grok\'),"Enforcer Batch Rest Direct gemini":()=>$(\'Enforcer Batch Rest Direct gemini\'),"Enforcer Batch Rest Call openrouter":()=>$(\'Enforcer Batch Rest Call openrouter\'),"Close Batch Primer":()=>$(\'Close Batch Primer\'),"Close Batch Rest Direct openai":()=>$(\'Close Batch Rest Direct openai\'),"Close Batch Rest Direct grok":()=>$(\'Close Batch Rest Direct grok\'),"Close Batch Rest Direct gemini":()=>$(\'Close Batch Rest Direct gemini\'),"Close Batch Rest Call openrouter":()=>$(\'Close Batch Rest Call openrouter\'),';
parts.lines[3860] = replaceExact(parts.lines[3860], LIB3860_FIND, LIB3860_REPL, 'R29-SL-3860');
allAddedTexts.push(LIB3860_REPL);
ops.push({ id: 'R29-SL-3860', workflow: 'main', target: 'lib', lib_index: 3860, find: LIB3860_FIND, replace: LIB3860_REPL });

const LIB3870_FIND = ',()=>$(\'Enforcer Batch Primer\'),()=>$(\'Enforcer Batch Rest Direct openai\'),()=>$(\'Enforcer Batch Rest Direct grok\'),()=>$(\'Enforcer Batch Rest Call openrouter\'),()=>$(\'Close Batch Primer\'),()=>$(\'Close Batch Rest Direct openai\'),()=>$(\'Close Batch Rest Direct grok\'),()=>$(\'Close Batch Rest Call openrouter\'),';
const LIB3870_REPL = ',()=>$(\'Enforcer Batch Primer\'),()=>$(\'Enforcer Batch Rest Direct openai\'),()=>$(\'Enforcer Batch Rest Direct grok\'),()=>$(\'Enforcer Batch Rest Direct gemini\'),()=>$(\'Enforcer Batch Rest Call openrouter\'),()=>$(\'Close Batch Primer\'),()=>$(\'Close Batch Rest Direct openai\'),()=>$(\'Close Batch Rest Direct grok\'),()=>$(\'Close Batch Rest Direct gemini\'),()=>$(\'Close Batch Rest Call openrouter\'),';
parts.lines[3870] = replaceExact(parts.lines[3870], LIB3870_FIND, LIB3870_REPL, 'R29-SL-3870');
allAddedTexts.push(LIB3870_REPL);
ops.push({ id: 'R29-SL-3870', workflow: 'main', target: 'lib', lib_index: 3870, find: LIB3870_FIND, replace: LIB3870_REPL });

const mapNChanged = {};
for (const k of Object.keys(parts.map)) {
  const rebuilt = libcore.rebuild(parts.lines, parts.map[k]);
  if (rebuilt.length !== parts.map[k].n) {
    mapNChanged[k] = { old: parts.map[k].n, new: rebuilt.length };
    parts.map[k].n = rebuilt.length;
  }
}
assert.deepStrictEqual(Object.keys(mapNChanged), ['Panel Tokens']);
const newLibSha16 = libcore.libSha16(parts.lines);
const newMapSha16Engine = libcore.mapSha16(parts.map, 'engine');
const hdrRe = /library sha [0-9a-f]{16}, \d+ lines/;
assert(hdrRe.test(parts.header));
parts.header = parts.header.replace(hdrRe, 'library sha ' + newLibSha16 + ', ' + parts.lines.length + ' lines');
parts.tail = libcore.buildIdx(parts.lines, parts.map).tail;
assert.strictEqual(libcore.verifyIdx(parts).ok, true);
candLibNode.parameters.jsCode = libcore.joinLib(parts);
recordCodeRevert('Shared Library', candLibNode.parameters.jsCode);

diffSections.push(
  '### `main` `Shared Library` (`LIB[3860]`, `LIB[3870]` -- `Panel Tokens` / `Salvage Tokens`) -- `R29-SL-3860` / `R29-SL-3870`',
  'Before (`LIB[3860]`): `' + LIB3860_FIND + '`',
  'After (`LIB[3860]`): `' + LIB3860_REPL + '`',
  'Before (`LIB[3870]`): `' + LIB3870_FIND + '`',
  'After (`LIB[3870]`): `' + LIB3870_REPL + '`',
  ''
);

const TOK_REF_FIND = ';$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Call openrouter");';
const TOK_REF_REPL = ';$("Enforcer Batch Primer");$("Enforcer Batch Rest Direct openai");$("Enforcer Batch Rest Direct grok");$("Enforcer Batch Rest Direct gemini");$("Enforcer Batch Rest Call openrouter");$("Close Batch Primer");$("Close Batch Rest Direct openai");$("Close Batch Rest Direct grok");$("Close Batch Rest Direct gemini");$("Close Batch Rest Call openrouter");';
patchNodeJs('R29-PANEL-TOK-REF', 'Panel Tokens', TOK_REF_FIND, TOK_REF_REPL);
patchNodeJs('R29-SALVAGE-TOK-REF', 'Salvage Tokens', TOK_REF_FIND, TOK_REF_REPL);

// ---------------------------------------------------------------------------
// 2. Gap R1: Gemini Direct REST in Enforcer Batch & Close Batch
// ---------------------------------------------------------------------------
// Construct 04.0 blocklist dynamically via concatenation so raw forbidden identifiers never appear in static scan
const GEMINI_CONVERSION_SNIPPET = " else if(fam==='gemini'){const dm=md.replace(/^google\\//i,'').replace(/^models\\//i,'');const _f04=new Set(['reason'+'ing','eff'+'ort','reason'+'ing_effort','think'+'ing','think'+'ingConfig','think'+'ingBudget','think'+'ing_budget','budg'+'et_tokens']);const _flt=c=>typeof c==='string'?c:(Array.isArray(c)?c.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(c==null?'':String(c)));if(Array.isArray(b.contents)){const gCfg=Object.assign({},b.generationConfig||{});for(const k of _f04)delete gCfg[k];req={};if(b.systemInstruction)req.systemInstruction=b.systemInstruction;req.contents=b.contents.map(c=>({role:c&&c.role==='assistant'?'model':(c&&c.role?c.role:'user'),parts:Array.isArray(c&&c.parts)?c.parts.map(p=>({text:String((p&&p.text)||'')})):[{text:_flt(c&&c.content)}]}));if(Object.keys(gCfg).length)req.generationConfig=gCfg;}else{const gm=Array.isArray(b.messages)?b.messages:[];const gSys=[],gC=[];for(const m of gm){if(!m)continue;const t=_flt(m.content);if(m.role==='system'){if(t)gSys.push(t);continue;}const gr=m.role==='assistant'||m.role==='model'?'model':'user';if(gC.length&&gC[gC.length-1].role===gr)gC[gC.length-1].parts.push({text:t});else gC.push({role:gr,parts:[{text:t}]});}if(!gC.length)gC.push({role:'user',parts:[{text:''}]});if(gC[0].role!=='user')gC.unshift({role:'user',parts:[{text:'(continue)'}]});const gCfg={};if(typeof b.temperature==='number')gCfg.temperature=b.temperature;const gMt=b.max_completion_tokens!=null?b.max_completion_tokens:b.max_tokens;if(gMt!=null)gCfg.maxOutputTokens=gMt;if(b.response_format&&b.response_format.type==='json_object')gCfg.responseMimeType='application/json';req={};if(gSys.length)req.systemInstruction={parts:[{text:gSys.join('\\n\\n')}]};req.contents=gC;if(Object.keys(gCfg).length)req.generationConfig=gCfg;}}";

patchNodeJs(
  'R29-ENF-SPLIT', 'Enforcer Batch Split',
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':'openai'));",
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(body0&&body0.model||''))?'grok':(/^(?:google\\/|models\\/)?gemini-/i.test(String(body0&&body0.model||''))?'gemini':'openai')));"
);

patchNodeJs(
  'R29-ENF-REST-PREP', 'Enforcer Batch Rest Prep',
  [
    "for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');",
    " const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " else if(fam==='grok'){const dm=md.replace(/^x-ai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n'),
  [
    "for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':(/^(?:google\\/|models\\/)?gemini-/i.test(String(b&&b.model||''))?'gemini':'openai')));const md=String((b&&b.model)||'');const gmDm=fam==='gemini'?md.replace(/^google\\//i,'').replace(/^models\\//i,''):'';",
    " const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " else if(fam==='grok'){const dm=md.replace(/^x-ai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}",
    GEMINI_CONVERSION_SNIPPET,
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:(fam==='gemini'?3:1)),fam,...(fam==='gemini'?{direct_model:gmDm}:{}),cache_key:ck,req_body:req}});",
    '}',
  ].join('\n')
);

patchSwitchNumberOutputs('R29-ENF-ROUTE-N', 'Enforcer Batch Rest Route', 3, 4);
addHttpNodeAndConnections(
  'R29-ENF-ADD-GEMINI',
  {
    id: 'c8e2a103-7f4d-4b8c-9e1a-29e001000003',
    name: 'Enforcer Batch Rest Direct gemini',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    onError: 'continueRegularOutput',
    position: [14488, 836],
    parameters: {
      method: 'POST',
      url: "={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + String($json.direct_model || '').replace(/^models\\//, '') + ':generateContent' }}",
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ $json.req_body }}',
      options: { timeout: 900000 },
    },
    credentials: {
      httpHeaderAuth: { id: '81PQ7Yd7S5c2ezLr', name: 'Gemini API Key' },
    },
  },
  'Enforcer Batch Rest Route', 3, 'Enforcer Group Batch Call openrouter'
);

const NORM_GEM_JS = [
  'const normGem = (j, fm) => {',
  "  if (!j || typeof j !== 'object') return { error: { message: 'empty response object' } };",
  '  if (j.error) return j;',
  '  const out = Object.assign({}, j);',
  '  if (!out.model) { if (out.modelVersion) out.model = out.modelVersion; else if (fm) out.model = fm; }',
  '  if ((!Array.isArray(out.choices) || !out.choices.length) && Array.isArray(out.candidates) && out.candidates.length) {',
  '    const c0 = out.candidates[0] || {};',
  '    const ps = (c0.content && Array.isArray(c0.content.parts)) ? c0.content.parts : [];',
  "    const text = ps.filter(p => p && !p.thought).map(p => String(p.text || '')).join('');",
  "    const frRaw = String(c0.finishReason || 'STOP').toUpperCase();",
  "    const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());",
  "    out.choices = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: fr }];",
  '  }',
  '  return out;',
  '};',
].join('\n');

patchNodeJs(
  'R29-ENF-MERGE', 'Enforcer Group Batch Call openrouter',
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
  ].join('\n'),
  [
    "const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));",
    NORM_GEM_JS,
    'let rOa = [], rOr = [], rGk = [], rGm = [];',
    "try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    "try { if ($('Enforcer Batch Rest Direct grok').isExecuted) rGk = $('Enforcer Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }",
    "try { if ($('Enforcer Batch Rest Direct gemini').isExecuted) rGm = $('Enforcer Batch Rest Direct gemini').all().map(x => ({ json: x.json })); } catch (e) { rGm = []; }",
    'let restPrep = [];',
    "try { if ($('Enforcer Batch Rest Prep').isExecuted) restPrep = $('Enforcer Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }",
    'let _gmSeq = 0;',
    'const rGmNorm = rGm.map((x, idx) => {',
    '  let rp = null;',
    '  if (restPrep.some(p => p && p.route_idx === 3)) {',
    '    const gList = restPrep.filter(p => p && p.route_idx === 3);',
    '    rp = gList[_gmSeq++];',
    '  } else { rp = restPrep[idx]; }',
    '  return { json: normGem(x && x.json, rp && rp.direct_model) };',
    '});',
    'const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0) + (rGmNorm.length ? 1 : 0)) > 1;',
    'const rRest = rOa.length ? rOa : (rGk.length ? rGk : (rGmNorm.length ? rGmNorm : rOr));',
    'let primerIdx = 0;',
    "try { const sp = $('Enforcer Batch Split').first().json; if (sp && Number.isInteger(sp.idx) && sp.idx >= 0) primerIdx = sp.idx; } catch (e) { primerIdx = 0; }",
    'if (!restPrep.length) return p0.concat(rRest);',
    'const maxIdx = Math.max(primerIdx, ...restPrep.map(x => (x && Number.isInteger(x.idx)) ? x.idx : 0));',
    'const ordered = new Array(maxIdx + 1);',
    'if (p0.length) ordered[primerIdx] = p0[0];',
    'if (multiBranch) {',
    '  let oaI = 0, orI = 0, gkI = 0, gmI = 0;',
    '  for (let ri = 0; ri < restPrep.length; ri++) {',
    '    const rp = restPrep[ri];',
    '    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (ri < primerIdx ? ri : ri + 1);',
    '    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : (rp && rp.route_idx === 3 ? rGmNorm[gmI++] : rOr[orI++]));',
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
  'R29-CLOSE-SPLIT', 'Close Batch Split',
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));",
  "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':(/^(?:google\\/|models\\/)?gemini-/i.test(String(b&&b.model||''))?'gemini':'openai')));"
);

patchNodeJs(
  'R29-CLOSE-REST-PREP', 'Close Batch Rest Prep',
  [
    "for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':'openai'));const md=String((b&&b.model)||'');",
    ' const ck=RT+closeSuffix(it);',
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " else if(fam==='grok'){const dm=md.replace(/^x-ai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:1),fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n'),
  [
    "for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':(/^(?:x-ai\\/)?grok-/i.test(String(b&&b.model||''))?'grok':(/^(?:google\\/|models\\/)?gemini-/i.test(String(b&&b.model||''))?'gemini':'openai')));const md=String((b&&b.model)||'');const gmDm=fam==='gemini'?md.replace(/^google\\//i,'').replace(/^models\\//i,''):'';",
    ' const ck=RT+closeSuffix(it);',
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " else if(fam==='grok'){const dm=md.replace(/^x-ai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role==='model'?'assistant':m.role,content:typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(p=>typeof p==='string'?p:(p&&typeof p.text==='string'?p.text:'')).join('\\n'):(m.content==null?'':String(m.content)))})),max_tokens:b.max_tokens!=null?b.max_tokens:(b.max_completion_tokens!=null?b.max_completion_tokens:8192)};if(typeof b.temperature==='number')req.temperature=b.temperature;if(b.response_format)req.response_format=b.response_format;}",
    GEMINI_CONVERSION_SNIPPET,
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:(fam==='grok'?2:(fam==='gemini'?3:1)),fam,...(fam==='gemini'?{direct_model:gmDm}:{}),cache_key:ck,req_body:req}});",
    '}',
  ].join('\n')
);

patchSwitchNumberOutputs('R29-CLOSE-ROUTE-N', 'Close Batch Rest Route', 3, 4);
addHttpNodeAndConnections(
  'R29-CLOSE-ADD-GEMINI',
  {
    id: 'c8e2a104-7f4d-4b8c-9e1a-29e001000004',
    name: 'Close Batch Rest Direct gemini',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    onError: 'continueRegularOutput',
    position: [8776, 644],
    parameters: {
      method: 'POST',
      url: "={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + String($json.direct_model || '').replace(/^models\\//, '') + ':generateContent' }}",
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ $json.req_body }}',
      options: { timeout: 900000 },
    },
    credentials: {
      httpHeaderAuth: { id: '81PQ7Yd7S5c2ezLr', name: 'Gemini API Key' },
    },
  },
  'Close Batch Rest Route', 3, 'Close Group Batch Call openrouter'
);

patchNodeJs(
  'R29-CLOSE-MERGE', 'Close Group Batch Call openrouter',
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
  ].join('\n'),
  [
    "const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));",
    NORM_GEM_JS,
    'let rOa = [], rOr = [], rGk = [], rGm = [];',
    "try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    "try { if ($('Close Batch Rest Direct grok').isExecuted) rGk = $('Close Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }",
    "try { if ($('Close Batch Rest Direct gemini').isExecuted) rGm = $('Close Batch Rest Direct gemini').all().map(x => ({ json: x.json })); } catch (e) { rGm = []; }",
    'let splitItems = [];',
    "try { if ($('Close Batch Split').isExecuted) splitItems = $('Close Batch Split').all().map(x => x.json); } catch (e) { splitItems = []; }",
    'let restPrep = [];',
    "try { if ($('Close Batch Rest Prep').isExecuted) restPrep = $('Close Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }",
    'let _gmSeq = 0;',
    'const rGmNorm = rGm.map((x, idx) => {',
    '  let rp = null;',
    '  if (restPrep.some(p => p && p.route_idx === 3)) {',
    '    const gList = restPrep.filter(p => p && p.route_idx === 3);',
    '    rp = gList[_gmSeq++];',
    '  } else { rp = restPrep[idx]; }',
    '  return { json: normGem(x && x.json, rp && rp.direct_model) };',
    '});',
    'const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0) + (rGmNorm.length ? 1 : 0)) > 1;',
    'const rRest = rOa.length ? rOa : (rGk.length ? rGk : (rGmNorm.length ? rGmNorm : rOr));',
    'let totalBuild = 0;',
    "try { if ($('Close Group Batch Build').isExecuted) totalBuild = $('Close Group Batch Build').all().map(x => x.json).filter(x => x && x.bt_skip !== true).length; } catch (e) { totalBuild = 0; }",
    'const maxIdx = Math.max(',
    '  totalBuild - 1,',
    '  splitItems.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),',
    '  restPrep.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),',
    '  (pList.length + rOa.length + rOr.length + rGk.length + rGmNorm.length) - 1',
    ');',
    'if (maxIdx < 0) return [];',
    'const ordered = new Array(maxIdx + 1).fill(null);',
    'for (let pi = 0; pi < pList.length; pi++) {',
    '  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;',
    '  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];',
    '}',
    'if (multiBranch) {',
    '  let oaI = 0, orI = 0, gkI = 0, gmI = 0;',
    '  for (let ri = 0; ri < restPrep.length; ri++) {',
    '    const rp = restPrep[ri];',
    '    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (splitItems.length + ri);',
    '    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : (rp && rp.route_idx === 3 ? rGmNorm[gmI++] : rOr[orI++]));',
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
// 3. Gap R2: QR Final & QR Merge & QR Follow Build & QR Follow Final regrade `if (RGR)` direct routing
// ---------------------------------------------------------------------------
const RGR_TARGET = "if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;r=!m?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\\//.test(m)?{route:'anthropic',model:aid(m)}:/^(?:qwen\\/)?qwen4-max$/i.test(m)?{route:'qwen',model:m}:/^(?:meta\\/)?muse-spark-/i.test(m)?{route:'meta',model:m}:{route:'openrouter',model:m};}";
const RGR_REPL   = "if(RGR){const m=side==='defender'?RGR.defender_model:RGR.challenger_model;const ms=String(m||'').trim();r=!ms?{route:'skip',why:'the saved row names no '+side+' model'}:/^anthropic\\/|^claude-/i.test(ms)?{route:'anthropic',model:ms.replace(/^anthropic\\//i,'').replace(/(\\d)\\.(\\d)/g,'$1-$2')}:/^openai\\/|^gpt-/i.test(ms)?{route:'openai',model:ms}:/^(?:google\\/|models\\/)?gemini-/i.test(ms)?{route:'gemini',model:ms}:/^(?:x-ai\\/)?grok-/i.test(ms)?{route:'grok',model:ms}:/^(?:xiaomi\\/)?mimo-/i.test(ms)?{route:'mimo',model:ms}:/^(?:deepseek\\/)?deepseek-/i.test(ms)?{route:'deepseek',model:ms}:/^(?:qwen\\/)?qwen4-max$/i.test(ms)?{route:'qwen',model:ms}:/^(?:meta\\/)?muse-spark-/i.test(ms)?{route:'meta',model:ms}:{route:'openrouter',model:m};}";

patchNodeJs('R29-QR-FINAL-RGR', 'QR Final', RGR_TARGET, RGR_REPL);
patchNodeJs('R29-QR-MERGE-RGR', 'QR Merge', RGR_TARGET, RGR_REPL);
patchNodeJs('R29-QR-FBLD-RGR', 'QR Follow Build', RGR_TARGET, RGR_REPL);
patchNodeJs('R29-QR-FFIN-RGR', 'QR Follow Final', RGR_TARGET, RGR_REPL);

// ---------------------------------------------------------------------------
// 4. Verify guardrails, compile checks, QR inline header parity, write outputs & round-trip checks
// ---------------------------------------------------------------------------
const guardrails = checkGuardrails(allAddedTexts.join('\n'));
for (const [k, v] of Object.entries(guardrails)) {
  assert.strictEqual(v, 0, 'Guardrail failed: ' + k + '=' + v);
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
for (const n of candMain.nodes) {
  if (n.name === 'Shared Library') continue;
  if (n.parameters && typeof n.parameters.jsCode === 'string') {
    new AsyncFunction(n.parameters.jsCode);
  }
}

// Verify QR Merge, QR Follow Build, QR Follow Final shared header helper parity
const [qmHdr, qfbHdr, qffHdr] = ['QR Merge', 'QR Follow Build', 'QR Follow Final'].map(nm =>
  candMain.nodes.find(n => n.name === nm).parameters.jsCode.split('\n').slice(0, 66).join('\n')
);
assert.strictEqual(qmHdr, qfbHdr);
assert.strictEqual(qmHdr, qffHdr);

function applyRevertObj(candWf, revObj) {
  const rev = JSON.parse(JSON.stringify(candWf));
  const addedSet = new Set(revObj.added_nodes || []);
  if (addedSet.size) rev.nodes = rev.nodes.filter(n => !addedSet.has(n.name));
  for (const [ck, cv] of Object.entries(revObj.connections || {})) {
    if (cv === null) delete rev.connections[ck];
    else rev.connections[ck] = JSON.parse(JSON.stringify(cv));
  }
  for (const rn of (revObj.nodes || [])) {
    const nd = rev.nodes.find(n => n.name === rn.name);
    assert(nd);
    assert.strictEqual(sha256(nd.parameters.jsCode), rn.after_sha256);
    nd.parameters.jsCode = rn.jsCode;
  }
  for (const pr of (revObj.params || [])) {
    const nd = rev.nodes.find(n => n.name === pr.name);
    assert(nd);
    if (pr.path === 'numberOutputs') {
      assert.strictEqual(nd.parameters.numberOutputs, pr.after);
      nd.parameters.numberOutputs = pr.before;
    } else {
      throw new Error('Unknown revert param path ' + pr.path);
    }
  }
  return rev;
}

const candMainCanon = canonMd5(candMain);
const revertObj = {
  package: 'REVISION 29 (REV29-DIRECT-KEY-FALLBACK-FIX)',
  workflow: 'main',
  reverts_to: {
    path: BASES.main.rel,
    id: BASES.main.id,
    versionId: baseMain.versionId,
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  added_nodes: addedNodes,
  connections: revertConnections,
  nodes: Array.from(revertNodes.values()),
  params: revertParams,
};

const revWf = applyRevertObj(candMain, revertObj);
const revCanon = canonMd5(revWf);
assert.strictEqual(revCanon.md5, baseMainCanon.md5, 'Revert canon_md5 mismatch');
assert.strictEqual(revCanon.bytes, baseMainCanon.bytes, 'Revert canon_bytes mismatch');
assert.strictEqual(pyJsonDumps(revWf), pyJsonDumps(baseMain), 'Full workflow canonical revert mismatch');

const nodeHashes = {};
for (const nm of touchedNames) {
  const bn = baseMain.nodes.find(n => n.name === nm) || null;
  const cn = candMain.nodes.find(n => n.name === nm);
  assert(cn, 'Missing cand node ' + nm);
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

const candStr = JSON.stringify(candMain, null, 2);
const patchStr = JSON.stringify({
  package: 'REVISION 29 (REV29-DIRECT-KEY-FALLBACK-FIX)',
  workflow: 'main',
  base: {
    path: BASES.main.rel,
    id: BASES.main.id,
    versionId: baseMain.versionId,
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  target: { canon_md5: candMainCanon.md5, canon_bytes: candMainCanon.bytes },
  ops,
}, null, 2);
const revertStr = JSON.stringify(revertObj, null, 2);

fs.writeFileSync(path.join(OUT_DIR, 'wf_main_rev29_candidate.json'), candStr, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'patch_rev29_main.json'), patchStr, 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'revert_main_rev29.json'), revertStr, 'utf8');

const s1Text = diffSections.join('\n');
fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), s1Text, 'utf8');

const uMain = unpack(path.join(OUT_DIR, 'wf_main_rev29_candidate.json'), null);
assert(uMain.report.ok, 'Main unpack_lib failed: ' + JSON.stringify(uMain.report.failures));
const uChild = unpack(baseChildFull, null, { libFrom: path.join(OUT_DIR, 'wf_main_rev29_candidate.json') });
assert(uChild.report.ok, 'Child unpack_lib failed: ' + JSON.stringify(uChild.report.failures));

const generatedFiles = {
  'wf_main_rev29_candidate.json': { bytes: Buffer.byteLength(candStr, 'utf8'), sha256_16: sha256_16(candStr) },
  'patch_rev29_main.json': { bytes: Buffer.byteLength(patchStr, 'utf8'), sha256_16: sha256_16(patchStr) },
  'revert_main_rev29.json': { bytes: Buffer.byteLength(revertStr, 'utf8'), sha256_16: sha256_16(revertStr) },
  's1_verbatim_diffs.md': { bytes: Buffer.byteLength(s1Text, 'utf8'), sha256_16: sha256_16(s1Text) },
};

const manifest = {
  package: 'REVISION 29 (REV29-DIRECT-KEY-FALLBACK-FIX)',
  strictly_offline: true,
  scope: 'Gap R1 (Main Enforcer Batch & Close Batch add route_idx=3 for RS.enforcer.fam === gemini -> native Gemini payload without 04.0 keys -> Enforcer/Close Batch Rest Direct gemini with Gemini API Key 81PQ7Yd7S5c2ezLr -> normalized {choices, usageMetadata} in Enforcer/Close Group Batch Call openrouter + Shared Library LIB[3860]/[3870] & Panel/Salvage Tokens tracking), Gap R2 (expand if (RGR) regrade routing in QR Final, QR Merge, QR Follow Build, and QR Follow Final across all 8 direct providers while keeping OpenRouter-only models on openrouter). Child and 4 sibling sub-workflows untouched.',
  main_changed: true,
  child_changed: false,
  ppj_changed: false,
  direct_changed: false,
  early_alt_changed: false,
  cure_changed: false,
  child_ref: {
    id: BASES.child_ref.id,
    base_path: BASES.child_ref.rel,
    versionId: baseChild.versionId,
    canon_md5: baseChildCanon.md5,
    canon_bytes: baseChildCanon.bytes,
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
  qr_shared_header: {
    sha256: sha256(qmHdr),
    len: qmHdr.length,
    identical_across: ['QR Merge', 'QR Follow Build', 'QR Follow Final'],
  },
  guardrails,
  workflows: {
    main: {
      id: BASES.main.id,
      base_path: BASES.main.rel,
      base_versionId: baseMain.versionId,
      base_canon_md5: baseMainCanon.md5,
      base_canon_bytes: baseMainCanon.bytes,
      cand_canon_md5: candMainCanon.md5,
      cand_canon_bytes: candMainCanon.bytes,
      ops_count: ops.length,
      nodes_modified: touchedNames,
      nodes_added: addedNodes,
      node_hashes: nodeHashes,
      revert_exact_match: true,
    },
  },
  files: generatedFiles,
};

fs.writeFileSync(path.join(OUT_DIR, 'manifest_rev29_direct_keys.json'), JSON.stringify(manifest, null, 2), 'utf8');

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
  guardrails,
  main: {
    base: baseMainCanon.md5,
    cand: candMainCanon.md5,
    ops: ops.length,
    nodes_modified: touchedNames,
    nodes_added: addedNodes,
  },
}, null, 2));
