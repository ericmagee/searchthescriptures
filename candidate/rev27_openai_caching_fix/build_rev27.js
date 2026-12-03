#!/usr/bin/env node
'use strict';
/**
 * Deterministic offline builder for Revision 27 (REV27-OPENAI-CACHING-FIX).
 * Applies surgical Bug A1, Bug A2, and Bug B fixes strictly offline across:
 *   - Main workflow (moMxiV4Irg1uRBZN, based on live Rev 25 3956ec63)
 *   - Child workflow (MqQHRl7mQQ0z8QdT, based on live Rev 19 d070fc9a)
 *   - Cure sub-workflow (c7366RPLb8vdMQg6, based on Rev 26 v2 fab881e1)
 * Leaves PPJ, Direct, Early Alt, /v1/chat/completions (30m default), and all prompt wordings unchanged.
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
    rel: 'live_snapshots/wf_main_rev25_readback.json',
    id: 'moMxiV4Irg1uRBZN',
    expectedVidPrefix: '3956ec63',
    expectedMd5: '3e108535dc4da6a5d494696e7e59ec28',
  },
  child: {
    rel: 'live_snapshots/wf_child_rev19_readback.json',
    id: 'MqQHRl7mQQ0z8QdT',
    expectedVidPrefix: 'd070fc9a',
    expectedMd5: '717b8670b45d14556dbb024ede83a48f',
  },
  cure: {
    rel: 'live_snapshots/wf_cure_rev26_readback.json',
    id: 'c7366RPLb8vdMQg6',
    expectedVid: 'ed7d151c-de96-433f-8a57-9305a6592eae',
    expectedMd5: 'fab881e11848cc90fe6af2b5e9af1cfd',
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
// Load base snapshots
// ---------------------------------------------------------------------------
const baseWfs = {};
const candWfs = {};
const baseCanons = {};
for (const [k, cfg] of Object.entries(BASES)) {
  const full = path.join(ROOT, cfg.rel);
  assert(fs.existsSync(full), 'Missing base snapshot: ' + cfg.rel);
  const wf = JSON.parse(fs.readFileSync(full, 'utf8'));
  assert.strictEqual(wf.id, cfg.id, k + ' id mismatch');
  if (cfg.expectedVid) assert.strictEqual(wf.versionId, cfg.expectedVid, k + ' versionId mismatch');
  if (cfg.expectedVidPrefix) assert(String(wf.versionId).startsWith(cfg.expectedVidPrefix), k + ' versionId prefix mismatch');
  const cm = canonMd5(wf);
  assert.strictEqual(cm.md5, cfg.expectedMd5, k + ' canon_md5 mismatch: got ' + cm.md5);
  baseWfs[k] = wf;
  baseCanons[k] = cm;
  candWfs[k] = JSON.parse(JSON.stringify(wf));
}

// Track ops & reverts cleanly per workflow
const mainOps = [];
const childOps = [];
const cureOps = [];
const mainRevertNodes = new Map();
const mainRevertParams = [];
const childRevertParams = [];
const allAddedTexts = [];
const diffSections = [
  '# Revision 27 (`REV27-OPENAI-CACHING-FIX`, `#817` / `#818`) Verbatim Diffs',
  '',
  `- Main Base (\`${BASES.main.rel}\`, \`versionId=${baseWfs.main.versionId}\`, \`canon_md5=${baseCanons.main.md5}\`)`,
  `- Child Base (\`${BASES.child.rel}\`, \`versionId=${baseWfs.child.versionId}\`, \`canon_md5=${baseCanons.child.md5}\`)`,
  `- Cure Base (\`${BASES.cure.rel}\`, \`versionId=${baseWfs.cure.versionId}\`, \`canon_md5=${baseCanons.cure.md5}\`)`,
  '- Sibling `ppj`, `direct`, `early_alt`: UNCHANGED (`ppj_changed=false`, `direct_changed=false`, `early_alt_changed=false`).',
  '',
];

function recordCodeRevert(map, wf, nodeName, afterCode) {
  const bn = wf.nodes.find(n => n.name === nodeName);
  assert(bn, 'Missing node for revert: ' + nodeName);
  map.set(nodeName, {
    name: nodeName,
    id: bn.id,
    before_sha256: sha256(bn.parameters.jsCode),
    after_sha256: sha256(afterCode),
    jsCode: bn.parameters.jsCode,
  });
}

function patchNodeJs(wfKey, wfObj, opsArr, revertMap, id, nodeName, target, replacement) {
  const nd = wfObj.nodes.find(n => n.name === nodeName);
  assert(nd && nd.parameters && typeof nd.parameters.jsCode === 'string', 'Missing code node ' + wfKey + ':' + nodeName);
  assert(!libcore.isStub(nd.parameters.jsCode), 'Refusing to edit stub directly: ' + nodeName);
  const next = replaceExact(nd.parameters.jsCode, target, replacement, id + ':' + nodeName);
  nd.parameters.jsCode = next;
  allAddedTexts.push(replacement);
  opsArr.push({ id, workflow: wfKey, target: 'node', node: nodeName, node_id: nd.id, target_text: target, replacement });
  recordCodeRevert(revertMap, baseWfs[wfKey], nodeName, next);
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

function patchCacheKeyParam(wfKey, wfObj, baseWfObj, opsArr, paramReverts, id, nodeName, expectedBefore, newVal) {
  const nd = wfObj.nodes.find(n => n.name === nodeName);
  const bnd = baseWfObj.nodes.find(n => n.name === nodeName);
  assert(nd && bnd && nd.parameters && nd.parameters.workflowInputs && nd.parameters.workflowInputs.value, 'Missing workflowInputs on ' + wfKey + ':' + nodeName);
  const cur = nd.parameters.workflowInputs.value.cache_key;
  assert.strictEqual(cur, expectedBefore, id + ' cache_key mismatch on ' + nodeName);
  nd.parameters.workflowInputs.value.cache_key = newVal;
  allAddedTexts.push(newVal);
  opsArr.push({ id, workflow: wfKey, target: 'workflowInput_cache_key', node: nodeName, node_id: nd.id, target_text: cur, replacement: newVal });
  paramReverts.push({
    name: nodeName,
    id: bnd.id,
    path: 'workflowInputs.value.cache_key',
    before: cur,
    after: newVal,
  });
  diffSections.push(
    `### \`${wfKey}\` \`${nodeName}\` (\`workflowInputs.value.cache_key\`) -- \`${id}\``,
    'Before:',
    '```',
    cur,
    '```',
    'After:',
    '```',
    newVal,
    '```',
    ''
  );
}

function patchHttpOptionsParam(wfKey, wfObj, baseWfObj, opsArr, paramReverts, id, nodeName, expectedBeforeObj, newObj) {
  const nd = wfObj.nodes.find(n => n.name === nodeName);
  const bnd = baseWfObj.nodes.find(n => n.name === nodeName);
  assert(nd && bnd && nd.parameters && nd.parameters.options, 'Missing options on ' + wfKey + ':' + nodeName);
  const cur = JSON.parse(JSON.stringify(nd.parameters.options));
  assert.deepStrictEqual(cur, expectedBeforeObj, id + ' options mismatch on ' + nodeName);
  nd.parameters.options = JSON.parse(JSON.stringify(newObj));
  allAddedTexts.push(JSON.stringify(newObj));
  opsArr.push({ id, workflow: wfKey, target: 'http_options', node: nodeName, node_id: nd.id, target_obj: cur, replacement_obj: newObj });
  paramReverts.push({
    name: nodeName,
    id: bnd.id,
    path: 'options',
    before: cur,
    after: JSON.parse(JSON.stringify(newObj)),
  });
  diffSections.push(
    `### \`${wfKey}\` \`${nodeName}\` (\`parameters.options\`) -- \`${id}\``,
    'Before:',
    '```json',
    JSON.stringify(cur),
    '```',
    'After:',
    '```json',
    JSON.stringify(newObj),
    '```',
    ''
  );
}

// ---------------------------------------------------------------------------
// 1. Shared Library edits in Main (`Bug B`: Alternate Cure Build, R2 Alternate Cure Build, Cure Build)
// ---------------------------------------------------------------------------
const baseLibNode = baseWfs.main.nodes.find(n => n.name === 'Shared Library');
const candLibNode = candWfs.main.nodes.find(n => n.name === 'Shared Library');
const parts = libcore.splitLib(candLibNode.parameters.jsCode);
const baseLibSha16 = libcore.libSha16(parts.lines);
const baseMapSha16Engine = libcore.mapSha16(parts.map, 'engine');
assert.strictEqual(baseLibSha16, 'f574dcd26526e58a', 'Unexpected base Shared Library sha16');
assert.deepStrictEqual(libcore.usersOfLine(parts.map, 3344), ['Alternate Cure Build', 'R2 Alternate Cure Build'], 'Unexpected LIB[3344] users');

const LIB3344_BEFORE = "const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;const __art=r.run_token||a.run_token||(String((a&&a.body&&a.body.prompt_cache_key)||'').split(':')[0]||null);out.push({json:{...(__art?{run_token:__art}:{}),cure:{...(__art?{run_token:__art}:{}),who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});});";
const LIB3344_AFTER  = "const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;const __art=r.run_token||a.run_token||(String((a&&a.body&&a.body.prompt_cache_key)||'').split(':')[0]||null);const __aps=a.pool_seat||a.seat;out.push({json:{...(__art?{run_token:__art}:{}),pool_seat:__aps,cure:{...(__art?{run_token:__art}:{}),who:'alternate',k,idx:a.idx,seat:a.seat,pool_seat:__aps,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});});";
parts.lines[3344] = replaceExact(parts.lines[3344], LIB3344_BEFORE, LIB3344_AFTER, 'R27-SL-3344');
allAddedTexts.push(LIB3344_AFTER);
mainOps.push({ id: 'R27-SL-3344', workflow: 'main', target: 'lib', lib_index: 3344, find: LIB3344_BEFORE, replace: LIB3344_AFTER });

const CB_TARGET = "return [{json:{cure:{who:'single',seat:B.judge_model,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];";
const CB_AFTER  = "const __sc=(()=>{try{return $('Init Seats').first().json||{};}catch(e){return {};}})();const __srt=__sc.run_token||B.run_token||null;const __sseat=__sc.single_judge||B.judge_model;return [{json:{...(__srt?{run_token:__srt}:{}),cure:{...(__srt?{run_token:__srt}:{}),who:'single',seat:__sseat,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];";
const cbEntry = parts.map['Cure Build'];
assert(cbEntry && Array.isArray(cbEntry.p), 'Missing MAP[Cure Build]');
const cbHits = cbEntry.p.map((e, i) => (Array.isArray(e) && typeof e[0] === 'string' && e[0].includes(CB_TARGET) ? i : -1)).filter(i => i >= 0);
assert.strictEqual(cbHits.length, 1, 'Expected unique MAP[Cure Build] target index');
const cbPIdx = cbHits[0];
cbEntry.p[cbPIdx][0] = replaceExact(cbEntry.p[cbPIdx][0], CB_TARGET, CB_AFTER, 'R27-MAP-CURE');
allAddedTexts.push(CB_AFTER);
mainOps.push({ id: 'R27-MAP-CURE', workflow: 'main', target: 'map_edit', key: 'Cure Build', p_index: cbPIdx, find: CB_TARGET, replace: CB_AFTER });

// Recompute MAP entry sizes, update header SHA & rebuild /*MIDX*//*LIDX*/
const mapNChanged = {};
for (const k of Object.keys(parts.map)) {
  const rebuilt = libcore.rebuild(parts.lines, parts.map[k]);
  if (rebuilt.length !== parts.map[k].n) {
    mapNChanged[k] = { old: parts.map[k].n, new: rebuilt.length };
    parts.map[k].n = rebuilt.length;
  }
}
assert.deepStrictEqual(
  Object.keys(mapNChanged).sort(),
  ['Alternate Cure Build', 'Cure Build', 'R2 Alternate Cure Build'],
  'Unexpected MAP entries changed size: ' + Object.keys(mapNChanged).join(', ')
);
const newLibSha16 = libcore.libSha16(parts.lines);
const newMapSha16Engine = libcore.mapSha16(parts.map, 'engine');
const hdrRe = /library sha [0-9a-f]{16}, \d+ lines/;
assert(hdrRe.test(parts.header), 'Shared Library header sha line missing');
parts.header = parts.header.replace(hdrRe, 'library sha ' + newLibSha16 + ', ' + parts.lines.length + ' lines');
parts.tail = libcore.buildIdx(parts.lines, parts.map).tail;
assert.strictEqual(libcore.verifyIdx(parts).ok, true, 'verifyIdx failed after rebuild');
candLibNode.parameters.jsCode = libcore.joinLib(parts);
recordCodeRevert(mainRevertNodes, baseWfs.main, 'Shared Library', candLibNode.parameters.jsCode);

diffSections.push(
  '### `main` `Shared Library` (`LIB[3344]`: `Alternate Cure Build` & Child `R2 Alternate Cure Build`) -- `R27-SL-3344`',
  'Before:',
  '```js',
  LIB3344_BEFORE,
  '```',
  'After:',
  '```js',
  LIB3344_AFTER,
  '```',
  '',
  '### `main` `Shared Library` (`MAP["Cure Build"].p[' + cbPIdx + ']`) -- `R27-MAP-CURE`',
  'Before:',
  '```js',
  CB_TARGET,
  '```',
  'After:',
  '```js',
  CB_AFTER,
  '```',
  ''
);

// ---------------------------------------------------------------------------
// 2. Main Bug A1 ops: Enforcer Group Batch
// ---------------------------------------------------------------------------
patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-ENF-SPLIT', 'Enforcer Batch Split',
  [
    'const it0=items[0];const body0=resolveBody(it0);',
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');",
    "return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];",
  ].join('\n'),
  [
    "const jIdx=items.findIndex(x=>x&&x.bt==='J');",
    'const primerIdx=jIdx>=0?jIdx:0;',
    'const it0=items[primerIdx];const body0=resolveBody(it0);',
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');",
    "const primerCk=RT+(it0&&it0.bt==='E'?':enf_e':':enforcer');",
    "return [{json:{idx:primerIdx,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:primerCk,body:body0}}];",
  ].join('\n')
);

patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-ENF-REST', 'Enforcer Batch Rest Prep',
  [
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    'const out=[];',
    "for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}",
    " out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});",
    '}',
  ].join('\n'),
  [
    "const jIdx=allIn.findIndex(x=>x&&x.bt==='J');",
    'const primerIdx=jIdx>=0?jIdx:0;',
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    'const out=[];',
    "for(let i=0;i<allIn.length;i++){if(i===primerIdx)continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');",
    " const ck=RT+(it&&it.bt==='E'?':enf_e':':enforcer');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});",
    '}',
  ].join('\n')
);

patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-ENF-MERGE', 'Enforcer Group Batch Call openrouter',
  [
    "const p0 = $('Enforcer Batch Primer').all().map(x => ({ json: x.json }));",
    'let rOa = [], rOr = [];',
    "try { if ($('Enforcer Batch Rest Direct openai').isExecuted) rOa = $('Enforcer Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Enforcer Batch Rest Call openrouter').isExecuted) rOr = $('Enforcer Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    'return p0.concat(rOa.length ? rOa : rOr);',
  ].join('\n'),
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
    "for (let i = 0; i < ordered.length; i++) { if (!ordered[i]) ordered[i] = { json: { error: 'pkgPDS: missing batch response slot ' + i } }; }",
    'return ordered;',
  ].join('\n')
);

const MAIN_ENF_CK_OLD = "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enforcer' }}";
patchCacheKeyParam('main', candWfs.main, baseWfs.main, mainOps, mainRevertParams, 'R27-ENF-RETRY-CK', 'Enforcer Retry Call openrouter', MAIN_ENF_CK_OLD, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enf_e' }}");
patchCacheKeyParam('main', candWfs.main, baseWfs.main, mainOps, mainRevertParams, 'R27-ENF-RESEND-CK', 'Enforcer Resend Call openrouter', MAIN_ENF_CK_OLD, "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ':enf_e' }}");

// ---------------------------------------------------------------------------
// 3. Main & Child Bug A2 ops: Alt Judge Enforcer eak isolation & Close Group Batch
// ---------------------------------------------------------------------------
const MAIN_ALT_JE_CK_NEW = "={{ ($json.run_token || $('Init Seats').first().json.run_token) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}";
patchCacheKeyParam('main', candWfs.main, baseWfs.main, mainOps, mainRevertParams, 'R27-AJE-CALL-CK', 'Alt Judge Enforcer Call openrouter', MAIN_ENF_CK_OLD, MAIN_ALT_JE_CK_NEW);
patchCacheKeyParam('main', candWfs.main, baseWfs.main, mainOps, mainRevertParams, 'R27-AJE-RETRY-CK', 'Alt Judge Enforcer Retry Call openrouter', MAIN_ENF_CK_OLD, MAIN_ALT_JE_CK_NEW);
patchCacheKeyParam('main', candWfs.main, baseWfs.main, mainOps, mainRevertParams, 'R27-AJE-RESEND-CK', 'Alt Judge Enforcer Resend Call openrouter', MAIN_ENF_CK_OLD, MAIN_ALT_JE_CK_NEW);

const CHILD_R2AJE_CK_OLD = "={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + ':enforcer' }}";
const CHILD_R2AJE_CK_NEW = "={{ ($json.run_token || ($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')) + (($json.eak || !/RULE ONE VERSE/.test(String(($json.body && $json.body.messages && $json.body.messages[0] && $json.body.messages[0].content) || ''))) ? ':alt_eak' : ':enforcer') }}";
patchCacheKeyParam('child', candWfs.child, baseWfs.child, childOps, childRevertParams, 'R27-R2AJE-CALL-CK', 'R2 Alt Judge Enforcer Call openrouter', CHILD_R2AJE_CK_OLD, CHILD_R2AJE_CK_NEW);
patchCacheKeyParam('child', candWfs.child, baseWfs.child, childOps, childRevertParams, 'R27-R2AJE-RETRY-CK', 'R2 Alt Judge Enforcer Retry Call openrouter', CHILD_R2AJE_CK_OLD, CHILD_R2AJE_CK_NEW);
patchCacheKeyParam('child', candWfs.child, baseWfs.child, childOps, childRevertParams, 'R27-R2AJE-RESEND-CK', 'R2 Alt Judge Enforcer Resend Call openrouter', CHILD_R2AJE_CK_OLD, CHILD_R2AJE_CK_NEW);

// Close Group Batch: prime DEFENDER copy=1 (:close_d) AND CHALLENGER copy=1 (:close_c) sequentially via Close Batch Primer (mode=each, waitForSubWorkflow=true),
// isolate :close_d / :close_c / :acx across Split/Rest/Retry, and reconstruct exact build index order in Close Group Batch Call openrouter (zero httpRequest options.batching edits).
patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-CLOSE-SPLIT', 'Close Batch Split',
  [
    'const it0=items[0];const body0=resolveBody(it0);',
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    "const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');",
    "return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];",
  ].join('\n'),
  [
    "function closeSuffix(it){if(!it||it.bt==='S')return ':acx';const a=$('Close Enforcer Build').all().map(x=>x.json).filter(j=>j&&j.cec_skip!==true);const j=a[it.k];return (j&&j.side==='CHALLENGER')?':close_c':':close_d';}",
    "function closePrimers(arr){const idxs=[];const seen=new Set();arr.forEach((it,i)=>{if(!it||it.bt!=='C')return;const s=closeSuffix(it);if(!seen.has(s)){seen.add(s);idxs.push(i);}});if(!idxs.length&&arr.length)idxs.push(0);return idxs;}",
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    "return closePrimers(items).map(idx=>{const it=items[idx];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');return {json:{idx,total:items.length,bt:it.bt,k:it.k,fam,model:(b&&b.model)||'',cache_key:RT+closeSuffix(it),body:b}};});",
  ].join('\n')
);

patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-CLOSE-REST', 'Close Batch Rest Prep',
  [
    "if(allIn.length<=1)return [{json:{has_rest:false}}];",
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    'const out=[];',
    "for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');",
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}",
    " out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});",
    '}',
  ].join('\n'),
  [
    "function closeSuffix(it){if(!it||it.bt==='S')return ':acx';const a=$('Close Enforcer Build').all().map(x=>x.json).filter(j=>j&&j.cec_skip!==true);const j=a[it.k];return (j&&j.side==='CHALLENGER')?':close_c':':close_d';}",
    "function closePrimers(arr){const idxs=[];const seen=new Set();arr.forEach((it,i)=>{if(!it||it.bt!=='C')return;const s=closeSuffix(it);if(!seen.has(s)){seen.add(s);idxs.push(i);}});if(!idxs.length&&arr.length)idxs.push(0);return idxs;}",
    "const primerSet=new Set();try{if($('Close Batch Split').isExecuted){for(const x of $('Close Batch Split').all()){if(x&&x.json&&Number.isInteger(x.json.idx))primerSet.add(x.json.idx);}}}catch(e){}",
    'if(!primerSet.size){for(const idx of closePrimers(allIn))primerSet.add(idx);}',
    "const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';",
    'const out=[];',
    "for(let i=0;i<allIn.length;i++){if(primerSet.has(i))continue;const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');",
    ' const ck=RT+closeSuffix(it);',
    ' let req=b;',
    " if(fam==='openai'){const dm=md.replace(/^openai\\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(ck).slice(0,64),prompt_cache_retention:'24h'};}",
    " out.push({json:{has_rest:true,idx:i,bt:it.bt,k:it.k,route_idx:fam==='openai'?0:1,fam,cache_key:ck,req_body:req}});",
    '}',
    'if(!out.length)return [{json:{has_rest:false}}];',
  ].join('\n')
);

patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-CLOSE-MERGE', 'Close Group Batch Call openrouter',
  [
    "const p0 = $('Close Batch Primer').all().map(x => ({ json: x.json }));",
    'let rOa = [], rOr = [];',
    "try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }",
    "try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }",
    'return p0.concat(rOa.length ? rOa : rOr);',
  ].join('\n'),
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
    "for (let i = 0; i < ordered.length; i++) { if (!ordered[i]) ordered[i] = { json: { error: 'pkgPDS: missing close batch response slot ' + i } }; }",
    'return ordered;',
  ].join('\n')
);

patchNodeJs(
  'main', candWfs.main, mainOps, mainRevertNodes,
  'R27-CLOSE-RETRY-BLD', 'Close Group Retry Build',
  "R.forEach((r,i)=>{const __b=P[i]?(P[i].body||__RB(P[i].bt,P[i].k)):undefined;if(r&&r.error&&P[i]&&__b)out.push({json:{rt:i,body:__b}});});",
  "const __CS=(bt,k)=>{if(bt==='S')return ':acx';const a=$('Close Enforcer Build').all().map(x=>x.json).filter(j=>j&&j.cec_skip!==true);const j=a[k];return (j&&j.side==='CHALLENGER')?':close_c':':close_d';};R.forEach((r,i)=>{const __b=P[i]?(P[i].body||__RB(P[i].bt,P[i].k)):undefined;if(r&&r.error&&P[i]&&__b)out.push({json:{rt:i,cache_suffix:__CS(P[i].bt,P[i].k),body:__b}});});"
);
patchCacheKeyParam(
  'main', candWfs.main, baseWfs.main, mainOps, mainRevertParams,
  'R27-CLOSE-RETRY-CK', 'Close Group Retry Call openrouter',
  MAIN_ENF_CK_OLD,
  "={{ ($json.run_token || $('Init Seats').first().json.run_token) + ($json.cache_suffix || ':close_d') }}"
);

// ---------------------------------------------------------------------------
// 4. Cure sub-workflow Bug B op: Prepare Cure Request (pool_seat + :single: scope)
// ---------------------------------------------------------------------------
const cureRevertNodes = new Map();
patchNodeJs(
  'cure', candWfs.cure, cureOps, cureRevertNodes,
  'R27-CURE-PREP', 'Prepare Cure Request',
  [
    "  const itemObj = raw.item && typeof raw.item === 'object' ? raw.item : {};",
    '  const cureObj = itemObj.cure || itemObj.fum || {};',
    "  const runToken = String(itemObj.run_token || cureObj.run_token || raw.parent_exec || 'odv1');",
    "  const seat = String(cureObj.seat || itemObj.seat || 'judge');",
    "  const convId = 'odv1-' + String(raw.parent_exec || '');",
    '  const res = sanitizeRequest({',
    '    fam,',
    '    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,',
    '    body: raw.body,',
    "    cache_key: runToken + ':judge:' + seat,",
    '    conv_id: convId,',
    "    stage: itemObj.fum ? 'fum' : 'cure'",
    '  });',
  ].join('\n'),
  [
    "  const itemObj = raw.item && typeof raw.item === 'object' ? raw.item : {};",
    '  const cureObj = itemObj.cure || itemObj.fum || {};',
    "  const runToken = String(itemObj.run_token || cureObj.run_token || (itemObj.fum && itemObj.fum.run_token) || raw.parent_exec || 'odv1');",
    "  const seat = String(cureObj.pool_seat || cureObj.seat || (itemObj.fum && (itemObj.fum.pool_seat || itemObj.fum.seat)) || itemObj.pool_seat || itemObj.seat || 'judge');",
    "  const scope = (cureObj.who === 'single' || (itemObj.fum && itemObj.fum.who === 'single') || itemObj.who === 'single') ? 'single' : 'judge';",
    "  const convId = 'odv1-' + String(raw.parent_exec || '');",
    '  const res = sanitizeRequest({',
    '    fam,',
    '    model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,',
    '    body: raw.body,',
    "    cache_key: runToken + ':' + scope + ':' + seat,",
    '    conv_id: convId,',
    "    stage: itemObj.fum ? 'fum' : 'cure'",
    '  });',
  ].join('\n')
);

// ---------------------------------------------------------------------------
// 5. Write candidate, patch, revert, verify exact revert round-trips, unpack Main+Child
// ---------------------------------------------------------------------------
const guardrails = checkGuardrails(allAddedTexts.join('\n') + '\n' + diffSections.join('\n'));
for (const [gk, gv] of Object.entries(guardrails)) {
  assert.strictEqual(gv, 0, 'Guardrail violation: ' + gk + '=' + gv);
}

function applyParamRevert(wf, pr) {
  const nd = wf.nodes.find(n => n.name === pr.name);
  assert(nd, 'Missing node for param revert: ' + pr.name);
  if (pr.path === 'workflowInputs.value.cache_key') {
    nd.parameters.workflowInputs.value.cache_key = JSON.parse(JSON.stringify(pr.before));
  } else if (pr.path === 'options') {
    nd.parameters.options = JSON.parse(JSON.stringify(pr.before));
  } else {
    throw new Error('Unknown param revert path: ' + pr.path);
  }
}

const manifests = {};
const generatedFiles = {};

const specs = [
  { key: 'main', candFile: 'wf_main_rev27_candidate.json', patchFile: 'patch_rev27_main.json', revertFile: 'revert_main_rev27.json', ops: mainOps, revNodes: mainRevertNodes, revParams: mainRevertParams },
  { key: 'child', candFile: 'wf_child_rev27_candidate.json', patchFile: 'patch_rev27_child.json', revertFile: 'revert_child_rev27.json', ops: childOps, revNodes: new Map(), revParams: childRevertParams },
  { key: 'cure', candFile: 'wf_cure_rev27_candidate.json', patchFile: 'patch_rev27_cure.json', revertFile: 'revert_cure_rev27.json', ops: cureOps, revNodes: cureRevertNodes, revParams: [] },
];

for (const sp of specs) {
  const cc = canonMd5(candWfs[sp.key]);
  const baseStr = JSON.stringify(baseWfs[sp.key]);
  const revWf = JSON.parse(JSON.stringify(candWfs[sp.key]));
  for (const rn of sp.revNodes.values()) {
    revWf.nodes.find(n => n.name === rn.name).parameters.jsCode = rn.jsCode;
  }
  for (const pr of sp.revParams) applyParamRevert(revWf, pr);
  assert.strictEqual(canonMd5(revWf).md5, baseCanons[sp.key].md5, sp.key + ' revert canon_md5 mismatch');
  assert.strictEqual(JSON.stringify(revWf), baseStr, sp.key + ' byte-exact revert mismatch');

  const modifiedNames = [
    ...Array.from(sp.revNodes.keys()),
    ...sp.revParams.map(p => p.name),
  ].filter((v, i, a) => a.indexOf(v) === i);

  const nodeHashes = {};
  for (const nm of modifiedNames) {
    const bn = baseWfs[sp.key].nodes.find(n => n.name === nm);
    const cn = candWfs[sp.key].nodes.find(n => n.name === nm);
    nodeHashes[nm] = {
      id: cn.id,
      type: cn.type,
      before_sha256: sha256(pyJsonDumps(bn.parameters)),
      after_sha256: sha256(pyJsonDumps(cn.parameters)),
      ...(cn.parameters.jsCode !== undefined ? {
        before_js_sha256: sha256(bn.parameters.jsCode),
        after_js_sha256: sha256(cn.parameters.jsCode),
        before_js_len: bn.parameters.jsCode.length,
        after_js_len: cn.parameters.jsCode.length,
      } : {}),
    };
  }

  const candStr = JSON.stringify(candWfs[sp.key], null, 2);
  const patchStr = JSON.stringify({
    package: 'REVISION 27 (REV27-OPENAI-CACHING-FIX)',
    workflow: sp.key,
    base: {
      path: BASES[sp.key].rel,
      id: BASES[sp.key].id,
      versionId: baseWfs[sp.key].versionId,
      canon_md5: baseCanons[sp.key].md5,
      canon_bytes: baseCanons[sp.key].bytes,
    },
    target: { canon_md5: cc.md5, canon_bytes: cc.bytes },
    ops: sp.ops,
  }, null, 2);
  const revertStr = JSON.stringify({
    package: 'REVISION 27 (REV27-OPENAI-CACHING-FIX)',
    workflow: sp.key,
    reverts_to: {
      path: BASES[sp.key].rel,
      id: BASES[sp.key].id,
      versionId: baseWfs[sp.key].versionId,
      canon_md5: baseCanons[sp.key].md5,
      canon_bytes: baseCanons[sp.key].bytes,
    },
    nodes: Array.from(sp.revNodes.values()),
    params: sp.revParams,
  }, null, 2);

  fs.writeFileSync(path.join(OUT_DIR, sp.candFile), candStr, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, sp.patchFile), patchStr, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, sp.revertFile), revertStr, 'utf8');

  generatedFiles[sp.candFile] = { bytes: Buffer.byteLength(candStr, 'utf8'), sha256_16: sha256_16(candStr) };
  generatedFiles[sp.patchFile] = { bytes: Buffer.byteLength(patchStr, 'utf8'), sha256_16: sha256_16(patchStr) };
  generatedFiles[sp.revertFile] = { bytes: Buffer.byteLength(revertStr, 'utf8'), sha256_16: sha256_16(revertStr) };

  manifests[sp.key] = {
    id: BASES[sp.key].id,
    base_path: BASES[sp.key].rel,
    base_versionId: baseWfs[sp.key].versionId,
    base_canon_md5: baseCanons[sp.key].md5,
    base_canon_bytes: baseCanons[sp.key].bytes,
    cand_canon_md5: cc.md5,
    cand_canon_bytes: cc.bytes,
    ops_count: sp.ops.length,
    nodes_modified: modifiedNames,
    node_hashes: nodeHashes,
    revert_exact_match: true,
  };
}

// Verify unpack_lib on generated main + child (V1..V5, all stubs compile)
const uMain = unpack(path.join(OUT_DIR, 'wf_main_rev27_candidate.json'), null);
assert(uMain.report.ok, 'Main unpack_lib failed: ' + JSON.stringify(uMain.report.failures));
const uChild = unpack(path.join(OUT_DIR, 'wf_child_rev27_candidate.json'), null, { libFrom: path.join(OUT_DIR, 'wf_main_rev27_candidate.json') });
assert(uChild.report.ok, 'Child unpack_lib failed: ' + JSON.stringify(uChild.report.failures));

const s1Text = diffSections.join('\n');
fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), s1Text, 'utf8');
generatedFiles['s1_verbatim_diffs.md'] = { bytes: Buffer.byteLength(s1Text, 'utf8'), sha256_16: sha256_16(s1Text) };

const manifest = {
  package: 'REVISION 27 (REV27-OPENAI-CACHING-FIX)',
  strictly_offline: true,
  scope: 'Bug A1 (Enforcer Batch Split/Rest Prep pick first J primer on :enforcer, isolate E on :enf_e including Retry/Resend, restore exact index mapping in Enforcer Group Batch Call openrouter), Bug A2 (isolate Alt Judge Enforcer & R2 Alt Judge Enforcer eak items onto :alt_eak while J stays on :enforcer; prime BOTH DEFENDER copy=1 :close_d AND CHALLENGER copy=1 :close_c sequentially via Close Batch Primer mode=each + waitForSubWorkflow=true with Close Batch Split/Rest Prep/Merge + Close Group Retry isolating :close_d / :close_c / :acx, zero httpRequest options.batching edits), Bug B (Cure Build run_token + single_judge + :single: scope; Alternate Cure & R2 Alternate Cure pool_seat; Prepare Cure Request pool_seat + single scope on live wf_cure_rev26_readback ed7d151c).',
  main_changed: true,
  child_changed: true,
  cure_changed: true,
  ppj_changed: false,
  direct_changed: false,
  early_alt_changed: false,
  shared_library_changed: true,
  shared_library: {
    base_sha16: baseLibSha16,
    new_sha16: newLibSha16,
    base_map_sha16_engine: baseMapSha16Engine,
    new_map_sha16_engine: newMapSha16Engine,
    lines_count: parts.lines.length,
    lines_changed: [3344],
    map_n_changed: mapNChanged,
    idx_verified: true,
    main_unpack_ok: uMain.report.ok,
    main_stub_nodes: uMain.report.stub_nodes,
    child_unpack_ok: uChild.report.ok,
    child_stub_nodes: uChild.report.stub_nodes,
  },
  guardrails,
  workflows: manifests,
  files: generatedFiles,
};

fs.writeFileSync(path.join(OUT_DIR, 'manifest_rev27_openai_caching.json'), JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  shared_library: {
    base_sha16: baseLibSha16,
    new_sha16: newLibSha16,
    lines: parts.lines.length,
    map_n_changed: mapNChanged,
    main_stubs: uMain.report.stub_nodes,
    child_stubs: uChild.report.stub_nodes,
  },
  guardrails,
  workflows: Object.fromEntries(Object.entries(manifests).map(([k, v]) => [k, { base: v.base_canon_md5, cand: v.cand_canon_md5, ops: v.ops_count, nodes: v.nodes_modified }])),
}, null, 2));
