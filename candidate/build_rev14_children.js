#!/usr/bin/env node
'use strict';
// candidate/build_rev14_children.js
// Builds REV14-QWEN-META-DIRECT candidate workflows & exact revert bundles for all 5 sub-workflows
// on top of the verified Rev 13 snapshots (ZERO live n8n or Supabase writes):
//   1. ODV1 Direct LLM Call (4mskYC013vUJARaE) -> candidate/wf_direct_llm_call_rev14_candidate.json
//   2. WALL-2024 Panel Judge Call (Y1VIsNB6KBrs1znP) -> candidate/wf_ppj_rev14_candidate.json
//   3. ODV1 Cure Call (c7366RPLb8vdMQg6) -> candidate/wf_cure_rev14_candidate.json
//   4. WALL-2024 Early Alternate (SX4ZWtgHNs96uBOo) -> candidate/wf_early_alt_rev14_candidate.json
//   5. Alternate Pass Call / Child 1 (MqQHRl7mQQ0z8QdT) -> candidate/wf_child_rev14_candidate.json

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SNAP = path.join(ROOT, 'live_snapshots');
const CAND = path.join(ROOT, 'candidate');

const QWEN_URL = 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions';
const QWEN_CRED = { httpHeaderAuth: { id: 'fGKTN4cTXlfr9fGp', name: 'Qwen API Key' } };

const META_URL = 'https://api.meta.ai/v1/chat/completions';
const META_CRED = { httpHeaderAuth: { id: 'ApgQeG9gX9U10m31', name: 'Meta API Key' } };

function sha256(s) {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex');
}

function detUuid(seed) {
  const h = crypto.createHash('md5').update(seed, 'utf8').digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function countOcc(hay, needle) {
  let c = 0, i = -1;
  while ((i = hay.indexOf(needle, i + 1)) >= 0) c++;
  return c;
}

function mustReplace(str, find, repl, label, expectedCount = 1) {
  const got = countOcc(str, find);
  if (got !== expectedCount) {
    throw new Error(`${label}: expected ${expectedCount} occurrence(s) of ${JSON.stringify(find.slice(0, 80))}, got ${got}`);
  }
  return str.split(find).join(repl);
}

function makeDirectHttpNode(name, url, cred, pos, templateNode) {
  return {
    id: detUuid('rev14:' + name),
    name,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: (templateNode && templateNode.typeVersion) || 4.3,
    position: pos,
    credentials: JSON.parse(JSON.stringify(cred)),
    parameters: {
      method: 'POST',
      url,
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ $json.req_body }}',
      options: { timeout: 900000 }
    },
    onError: 'continueRegularOutput'
  };
}

function patchSharedSanitizer(code, label) {
  let c = code;
  c = mustReplace(
    c,
    "const DIRECT_FAM_ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];",
    "const DIRECT_FAM_ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek', 'qwen', 'meta'];",
    label + ':DIRECT_FAM_ORDER'
  );
  c = mustReplace(
    c,
    "if (/^(?:xiaomi\\/)?mimo-/.test(m)) return 'mimo';\n  return 'openrouter';",
    "if (/^(?:xiaomi\\/)?mimo-/.test(m)) return 'mimo';\n  if (/^(?:qwen\\/)?qwen4-max$/i.test(m)) return 'qwen';\n  if (/^(?:meta\\/)?muse-spark-/i.test(m)) return 'meta';\n  return 'openrouter';",
    label + ':normalizeFam'
  );
  c = mustReplace(
    c,
    "if (fam === 'mimo') return m.replace(/^xiaomi\\//i, '');\n  return m;",
    "if (fam === 'mimo') return m.replace(/^xiaomi\\//i, '');\n  if (fam === 'qwen') return m.replace(/^qwen\\//i, '');\n  if (fam === 'meta') return m.replace(/^meta\\//i, '');\n  return m;",
    label + ':normalizeDirectModel'
  );
  c = mustReplace(
    c,
    "if (fam === 'grok' || fam === 'deepseek' || fam === 'mimo') {",
    "if (fam === 'grok' || fam === 'deepseek' || fam === 'mimo' || fam === 'qwen' || fam === 'meta') {",
    label + ':sanitizeRequest'
  );
  return c;
}

function patchNormalizeEnvelopeUsage(code, label) {
  return mustReplace(
    code,
    "  return out;\n}",
    "  if (out.usage && typeof out.usage === 'object') {\n" +
    "    const u = Object.assign({}, out.usage);\n" +
    "    if (u.cached_tokens != null) {\n" +
    "      const ptd = Object.assign({}, u.prompt_tokens_details || {});\n" +
    "      if (ptd.cached_tokens == null) ptd.cached_tokens = Number(u.cached_tokens) || 0;\n" +
    "      u.prompt_tokens_details = ptd;\n" +
    "    }\n" +
    "    if (u.reasoning_tokens != null) {\n" +
    "      const ctd = Object.assign({}, u.completion_tokens_details || {});\n" +
    "      if (ctd.reasoning_tokens == null) ctd.reasoning_tokens = Number(u.reasoning_tokens) || 0;\n" +
    "      u.completion_tokens_details = ctd;\n" +
    "    }\n" +
    "    out.usage = u;\n" +
    "  }\n  return out;\n}",
    label + ':normalizeEnvelopeUsage'
  );
}

function writeCandidateAndRevert(baseFile, candFile, revertFile, transformFn) {
  const basePath = path.join(SNAP, baseFile);
  const baseRaw = fs.readFileSync(basePath, 'utf8');
  const orig = JSON.parse(baseRaw);
  const wf = JSON.parse(baseRaw);

  const summary = transformFn(wf, orig);

  const candOut = JSON.stringify(wf).replace(/\r\n/g, '\n').replace(/\u2014/g, '\\u2014');
  if (candOut.includes('\r')) throw new Error(`${candFile}: CR character detected`);
  if (candOut.includes('\u2014')) throw new Error(`${candFile}: raw em-dash detected`);

  const candPath = path.join(CAND, candFile);
  fs.writeFileSync(candPath, candOut, 'utf8');

  const revertObj = {
    package: 'REV14-QWEN-META-DIRECT',
    workflow: orig.id,
    name: orig.name,
    versionId: orig.versionId || null,
    base_file: `live_snapshots/${baseFile}`,
    base_file_sha256: sha256(baseRaw),
    cand_file: `candidate/${candFile}`,
    cand_file_sha256: sha256(candOut),
    summary,
    base_snapshot: {
      name: orig.name,
      nodes: orig.nodes,
      connections: orig.connections,
      settings: orig.settings || {}
    }
  };
  const revOut = JSON.stringify(revertObj, null, 2).replace(/\r\n/g, '\n').replace(/\u2014/g, '\\u2014');
  fs.writeFileSync(path.join(CAND, revertFile), revOut + '\n', 'utf8');
  console.log(`Built ${candFile} (nodes=${wf.nodes.length}, sha256=${sha256(candOut).slice(0, 16)}) + ${revertFile}`);
}

function buildDirectLlm() {
  writeCandidateAndRevert(
    'wf_direct_llm_call_rev13_readback.json',
    'wf_direct_llm_call_rev14_candidate.json',
    'revert_direct_llm_call_rev14.json',
    (wf) => {
      const prep = wf.nodes.find(n => n.name === 'Prepare Direct Request');
      if (!prep) throw new Error('Missing Prepare Direct Request');
      prep.parameters.jsCode = patchSharedSanitizer(prep.parameters.jsCode, 'DirectLLM');
      prep.parameters.jsCode = mustReplace(
        prep.parameters.jsCode,
        "const ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];",
        "const ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek', 'qwen', 'meta'];",
        'DirectLLM:ORDER'
      );

      const norm = wf.nodes.find(n => n.name === 'Normalize Direct Response');
      if (!norm) throw new Error('Missing Normalize Direct Response');
      norm.parameters.jsCode = patchNormalizeEnvelopeUsage(norm.parameters.jsCode, 'DirectLLM');

      const sw = wf.nodes.find(n => n.name === 'Direct Route');
      if (!sw || sw.parameters.numberOutputs !== 7) throw new Error('Unexpected Direct Route switch');
      sw.parameters.numberOutputs = 9;

      const tpl = wf.nodes.find(n => n.name === 'Direct Call deepseek');
      const qwenNode = makeDirectHttpNode('Direct Call qwen', QWEN_URL, QWEN_CRED, [800, 830], tpl);
      const metaNode = makeDirectHttpNode('Direct Call meta', META_URL, META_CRED, [800, 940], tpl);
      wf.nodes.push(qwenNode, metaNode);

      const swConn = wf.connections['Direct Route'].main;
      if (!Array.isArray(swConn) || swConn.length !== 7) throw new Error('Unexpected Direct Route connections length');
      swConn.push([{ node: 'Direct Call qwen', type: 'main', index: 0 }]);
      swConn.push([{ node: 'Direct Call meta', type: 'main', index: 0 }]);
      wf.connections['Direct Call qwen'] = { main: [[{ node: 'Normalize Direct Response', type: 'main', index: 0 }]] };
      wf.connections['Direct Call meta'] = { main: [[{ node: 'Normalize Direct Response', type: 'main', index: 0 }]] };
      return { added_nodes: ['Direct Call qwen', 'Direct Call meta'], route_idx: { qwen: 7, meta: 8 } };
    }
  );
}

function buildPpj() {
  writeCandidateAndRevert(
    'wf_ppj_rev13_readback.json',
    'wf_ppj_rev14_candidate.json',
    'revert_ppj_rev14.json',
    (wf) => {
      const prep = wf.nodes.find(n => n.name === 'Prepare PPJ Request');
      if (!prep) throw new Error('Missing Prepare PPJ Request');
      prep.parameters.jsCode = patchSharedSanitizer(prep.parameters.jsCode, 'PPJ');
      prep.parameters.jsCode = mustReplace(
        prep.parameters.jsCode,
        "const PPJ_ORDER = ['deepseek', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'anthropic'];",
        "const PPJ_ORDER = ['deepseek', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'anthropic', 'qwen', 'meta'];",
        'PPJ:PPJ_ORDER'
      );

      const wrap = wf.nodes.find(n => n.name === 'Wrap');
      if (!wrap) throw new Error('Missing Wrap');
      wrap.parameters.jsCode = patchNormalizeEnvelopeUsage(wrap.parameters.jsCode, 'PPJ');

      const rem = wf.nodes.find(n => n.name === 'Provider Removed Reply');
      if (!rem) throw new Error('Missing Provider Removed Reply');
      rem.parameters.jsCode = mustReplace(
        rem.parameters.jsCode,
        'Allowed: deepseek, openai, gemini, grok, mimo, openrouter, anthropic.',
        'Allowed: deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta.',
        'PPJ:ProviderRemovedReply'
      );

      const sw = wf.nodes.find(n => n.name === 'Provider Route');
      if (!sw || sw.parameters.numberOutputs !== 7 || sw.parameters.fallbackOutput !== 'extra') {
        throw new Error('Unexpected Provider Route switch');
      }
      sw.parameters.numberOutputs = 9;

      const tpl = wf.nodes.find(n => n.name === 'Call deepseek');
      const qwenNode = makeDirectHttpNode('Call qwen', QWEN_URL, QWEN_CRED, [780, 845], tpl);
      const metaNode = makeDirectHttpNode('Call meta', META_URL, META_CRED, [780, 950], tpl);
      wf.nodes.push(qwenNode, metaNode);

      const swConn = wf.connections['Provider Route'].main;
      if (!Array.isArray(swConn) || swConn.length !== 8 || swConn[7][0].node !== 'Provider Removed Reply') {
        throw new Error('Unexpected Provider Route connections');
      }
      swConn.splice(7, 0, [{ node: 'Call qwen', type: 'main', index: 0 }], [{ node: 'Call meta', type: 'main', index: 0 }]);
      wf.connections['Call qwen'] = { main: [[{ node: 'Wrap', type: 'main', index: 0 }]] };
      wf.connections['Call meta'] = { main: [[{ node: 'Wrap', type: 'main', index: 0 }]] };
      return { added_nodes: ['Call qwen', 'Call meta'], route_idx: { qwen: 7, meta: 8 }, fallback_shifted: '7->9' };
    }
  );
}

function buildCure() {
  writeCandidateAndRevert(
    'wf_cure_rev13_readback.json',
    'wf_cure_rev14_candidate.json',
    'revert_cure_rev14.json',
    (wf) => {
      const prep = wf.nodes.find(n => n.name === 'Prepare Cure Request');
      if (!prep) throw new Error('Missing Prepare Cure Request');
      prep.parameters.jsCode = patchSharedSanitizer(prep.parameters.jsCode, 'Cure');
      prep.parameters.jsCode = mustReplace(
        prep.parameters.jsCode,
        "const CURE_MAP = { 0: 'deepseek', 1: 'openai', 2: 'gemini', 3: 'grok', 4: 'mimo', 5: 'openrouter', 7: 'anthropic' };",
        "const CURE_MAP = { 0: 'deepseek', 1: 'openai', 2: 'gemini', 3: 'grok', 4: 'mimo', 5: 'openrouter', 7: 'anthropic', 8: 'qwen', 9: 'meta' };",
        'Cure:CURE_MAP'
      );

      const norm = wf.nodes.find(n => n.name === 'Normalize Cure Response');
      if (!norm) throw new Error('Missing Normalize Cure Response');
      norm.parameters.jsCode = patchNormalizeEnvelopeUsage(norm.parameters.jsCode, 'Cure');

      const sw = wf.nodes.find(n => n.name === 'Cure Call Route');
      if (!sw || sw.parameters.numberOutputs !== 8 || sw.parameters.fallbackOutput !== 'extra') {
        throw new Error('Unexpected Cure Call Route switch');
      }
      sw.parameters.numberOutputs = 10;

      const tpl = wf.nodes.find(n => n.name === 'Cure Call deepseek');
      const qwenNode = makeDirectHttpNode('Cure Call qwen', QWEN_URL, QWEN_CRED, [580, 620], tpl);
      const metaNode = makeDirectHttpNode('Cure Call meta', META_URL, META_CRED, [580, 720], tpl);
      wf.nodes.push(qwenNode, metaNode);

      const swConn = wf.connections['Cure Call Route'].main;
      if (!Array.isArray(swConn) || swConn.length !== 9 || swConn[8][0].node !== 'Provider Removed Stop') {
        throw new Error('Unexpected Cure Call Route connections');
      }
      swConn.splice(8, 0, [{ node: 'Cure Call qwen', type: 'main', index: 0 }], [{ node: 'Cure Call meta', type: 'main', index: 0 }]);
      wf.connections['Cure Call qwen'] = { main: [[{ node: 'Normalize Cure Response', type: 'main', index: 0 }]] };
      wf.connections['Cure Call meta'] = { main: [[{ node: 'Normalize Cure Response', type: 'main', index: 0 }]] };
      return { added_nodes: ['Cure Call qwen', 'Cure Call meta'], route_idx: { qwen: 8, meta: 9 }, fallback_shifted: '8->10' };
    }
  );
}

function buildEarlyAlt() {
  writeCandidateAndRevert(
    'wf_early_alt_rev13_readback.json',
    'wf_early_alt_rev14_candidate.json',
    'revert_early_alt_rev14.json',
    (wf) => {
      const prep = wf.nodes.find(n => n.name === 'Prepare Early Alt Request');
      if (!prep) throw new Error('Missing Prepare Early Alt Request');
      prep.parameters.jsCode = patchSharedSanitizer(prep.parameters.jsCode, 'EarlyAlt');
      prep.parameters.jsCode = mustReplace(
        prep.parameters.jsCode,
        "const EA_ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];",
        "const EA_ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek', 'qwen', 'meta'];",
        'EarlyAlt:EA_ORDER'
      );

      const norm = wf.nodes.find(n => n.name === 'Normalize Early Alt Response');
      if (!norm) throw new Error('Missing Normalize Early Alt Response');
      norm.parameters.jsCode = patchNormalizeEnvelopeUsage(norm.parameters.jsCode, 'EarlyAlt');

      const sw = wf.nodes.find(n => n.name === 'Early Alt Route');
      if (!sw || sw.parameters.numberOutputs !== 7) throw new Error('Unexpected Early Alt Route switch');
      sw.parameters.numberOutputs = 9;

      const tpl = wf.nodes.find(n => n.name === 'Early Alt Call deepseek');
      const qwenNode = makeDirectHttpNode('Early Alt Call qwen', QWEN_URL, QWEN_CRED, [620, 390], tpl);
      const metaNode = makeDirectHttpNode('Early Alt Call meta', META_URL, META_CRED, [620, 480], tpl);
      wf.nodes.push(qwenNode, metaNode);

      const swConn = wf.connections['Early Alt Route'].main;
      if (!Array.isArray(swConn) || swConn.length !== 7) throw new Error('Unexpected Early Alt Route connections');
      swConn.push([{ node: 'Early Alt Call qwen', type: 'main', index: 0 }]);
      swConn.push([{ node: 'Early Alt Call meta', type: 'main', index: 0 }]);
      wf.connections['Early Alt Call qwen'] = { main: [[{ node: 'Normalize Early Alt Response', type: 'main', index: 0 }]] };
      wf.connections['Early Alt Call meta'] = { main: [[{ node: 'Normalize Early Alt Response', type: 'main', index: 0 }]] };
      return { added_nodes: ['Early Alt Call qwen', 'Early Alt Call meta'], route_idx: { qwen: 7, meta: 8 } };
    }
  );
}

function buildChild1() {
  writeCandidateAndRevert(
    'wf_child_rev13_readback.json',
    'wf_child_rev14_candidate.json',
    'revert_child_rev14.json',
    (wf) => {
      const r2Seated = wf.nodes.find(n => n.name === 'R2 Alt Seated');
      if (!r2Seated) throw new Error('Missing R2 Alt Seated');
      r2Seated.parameters.jsCode = mustReplace(
        r2Seated.parameters.jsCode,
        "const judges=AB.map(a=>({seat:a.seat,fam:'openrouter',api_model:a.api_model,body:a.body}));",
        "const judges=AB.map(a=>({seat:a.seat,fam:a.fam||'openrouter',api_model:a.api_model,body:a.body}));",
        'Child1:R2 Alt Seated'
      );

      let directPatched = 0;
      let curePatched = 0;
      const MIMO_TAIL = "if(/^(?:xiaomi\\/)?mimo-/.test(m))return 'mimo';return 'openrouter';";
      const NEW_TAIL = "if(/^(?:xiaomi\\/)?mimo-/.test(m))return 'mimo';if(/^(?:qwen\\/)?qwen4-max$/i.test(m))return 'qwen';if(/^(?:meta\\/)?muse-spark-/i.test(m))return 'meta';return 'openrouter';";
      const CURE_ARR_OLD = "['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic']";
      const CURE_ARR_NEW = "['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic','qwen','meta']";

      for (const n of wf.nodes) {
        if (n.type !== 'n8n-nodes-base.executeWorkflow') continue;
        const val = n.parameters && n.parameters.workflowInputs && n.parameters.workflowInputs.value;
        if (!val) continue;
        if (typeof val.fam === 'string' && val.fam.includes('mimo-')) {
          val.fam = mustReplace(val.fam, MIMO_TAIL, NEW_TAIL, 'Child1:' + n.name + ':fam');
          directPatched++;
        } else if (typeof val.route === 'string' && val.route.includes('mimo-')) {
          val.route = mustReplace(val.route, MIMO_TAIL, NEW_TAIL, 'Child1:' + n.name + ':route_fam');
          val.route = mustReplace(val.route, CURE_ARR_OLD, CURE_ARR_NEW, 'Child1:' + n.name + ':route_arr');
          curePatched++;
        }
      }
      if (directPatched !== 8 || curePatched !== 2) {
        throw new Error(`Child1 executeWorkflow count mismatch: direct=${directPatched}, cure=${curePatched}`);
      }
      return { modified_nodes: ['R2 Alt Seated'], direct_exec_patched: directPatched, cure_exec_patched: curePatched };
    }
  );
}

buildDirectLlm();
buildPpj();
buildCure();
buildEarlyAlt();
buildChild1();
