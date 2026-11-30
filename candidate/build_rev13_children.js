#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const LIVE = path.join(ROOT, 'live_snapshots');
const CAND = path.join(ROOT, 'candidate');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function writeCleanJson(p, obj, escapeExistingU2014 = false) {
  let s = JSON.stringify(obj, null, 2).replace(/\r\n/g, '\n');
  if (escapeExistingU2014) s = s.replace(/\u2014/g, '\\u2014');
  if (/\u2014/.test(s)) throw new Error('Hygiene violation: raw em dash in ' + p);
  if (/\r/.test(s)) throw new Error('Hygiene violation: CR character in ' + p);
  fs.writeFileSync(p, s + '\n', 'utf8');
  return s;
}

// Verify no adjacent '}}' inside any n8n expression '={{ ... }}'
function assertNoAdjacentBracesInExpr(wf, label) {
  function scan(val, where) {
    if (typeof val === 'string') {
      if (val.startsWith('={{') && val.endsWith('}}')) {
        const inner = val.slice(3, -2);
        if (inner.includes('}}')) {
          throw new Error(`Adjacent "}}" inside expression in ${label} at ${where}: ${inner.slice(0, 180)}`);
        }
      }
    } else if (Array.isArray(val)) {
      val.forEach((v, i) => scan(v, `${where}[${i}]`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) scan(v, `${where}.${k}`);
    }
  }
  for (const n of wf.nodes || []) {
    scan(n.parameters, `node(${n.name}).parameters`);
  }
}

// Shared JS source fragments embedded verbatim into workflow Code nodes.
// Keep ASCII only (no em dash), zero CR, single-quote safe.
const SHARED_SANITIZER_JS = `
const DIRECT_FAM_ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];
const FORBIDDEN_04_KEYS = new Set([
  'reasoning',
  'effort',
  'reasoning_effort',
  'thinking',
  'thinkingConfig',
  'thinkingBudget',
  'thinking_budget',
  'budget_tokens'
]);

function deepCleanClone(val) {
  if (Array.isArray(val)) return val.map(deepCleanClone);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (FORBIDDEN_04_KEYS.has(k)) continue;
      out[k] = deepCleanClone(v);
    }
    return out;
  }
  return val;
}

function normalizeFam(rawFam, rawModel) {
  const f = String(rawFam || '').trim().toLowerCase();
  if (f === 'google') return 'gemini';
  if (f === 'xai' || f === 'x-ai') return 'grok';
  if (f === 'xiaomi') return 'mimo';
  if (DIRECT_FAM_ORDER.includes(f)) return f;
  if (f) throw new Error('FAIL-CLOSED (REV13): unsupported provider fam "' + f + '"');
  const m = String(rawModel || '').trim().toLowerCase();
  if (/^anthropic\\/|^claude-/.test(m)) return 'anthropic';
  if (/^openai\\/|^gpt-/.test(m)) return 'openai';
  if (/^(?:google\\/|models\\/)?gemini-/.test(m)) return 'gemini';
  if (/^(?:x-ai\\/)?grok-/.test(m)) return 'grok';
  if (/^(?:deepseek\\/)?deepseek-/.test(m)) return 'deepseek';
  if (/^(?:xiaomi\\/)?mimo-/.test(m)) return 'mimo';
  return 'openrouter';
}

function normalizeDirectModel(fam, rawModel) {
  const m = String(rawModel || '').trim();
  if (!m) throw new Error('FAIL-CLOSED (REV13): missing model for fam "' + fam + '"');
  if (fam === 'anthropic') {
    return m.replace(/^anthropic\\//i, '').replace(/(\\d)\\.(\\d)/g, '$1-$2');
  }
  if (fam === 'openai') return m.replace(/^openai\\//i, '');
  if (fam === 'gemini') return m.replace(/^google\\//i, '').replace(/^models\\//i, '');
  if (fam === 'grok') return m.replace(/^x-ai\\//i, '');
  if (fam === 'deepseek') {
    if (/^(?:deepseek\\/)?deepseek-v4\\.1-flash-1017$/i.test(m)) return 'deepseek-flash';
    return m.replace(/^deepseek\\//i, '');
  }
  if (fam === 'mimo') return m.replace(/^xiaomi\\//i, '');
  return m;
}

function flattenContent(c) {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c.map(p => (typeof p === 'string' ? p : (p && typeof p.text === 'string' ? p.text : ''))).join('\\n');
  }
  return c == null ? '' : String(c);
}

function geminiToMessages(body) {
  const msgs = [];
  if (body.systemInstruction) {
    const sysText = Array.isArray(body.systemInstruction.parts)
      ? body.systemInstruction.parts.map(p => p && p.text || '').join('\\n')
      : flattenContent(body.systemInstruction);
    if (sysText) msgs.push({ role: 'system', content: sysText });
  }
  if (Array.isArray(body.contents)) {
    for (const c of body.contents) {
      const role = c && c.role === 'model' ? 'assistant' : 'user';
      const text = Array.isArray(c && c.parts) ? c.parts.map(p => p && p.text || '').join('\\n') : '';
      msgs.push({ role, content: text });
    }
  }
  return msgs;
}

function sanitizeAnthropicBreakpoints(sys, msgs) {
  const refs = [];
  if (Array.isArray(sys)) {
    sys.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'sys', b, idx: i });
    });
  }
  if (Array.isArray(msgs)) {
    msgs.forEach((m, mi) => {
      if (m && Array.isArray(m.content)) {
        m.content.forEach((b, bi) => {
          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'msg', b, mi, bi });
        });
      }
    });
  }
  // Anthropic allows max 4 cache_control breakpoints: keep earliest system breakpoints and latest message breakpoint(s).
  if (refs.length > 4) {
    const sysRefs = refs.filter(r => r.kind === 'sys');
    const msgRefs = refs.filter(r => r.kind === 'msg');
    const keep = new Set();
    for (const r of sysRefs.slice(0, 2)) keep.add(r);
    const rem = 4 - keep.size;
    for (const r of msgRefs.slice(-rem)) keep.add(r);
    for (const r of refs) {
      if (!keep.has(r)) delete r.b.cache_control;
    }
  }
}

function sanitizeRequest(input) {
  const fam = normalizeFam(input.fam, input.model || (input.body && input.body.model));
  const rawBody = input.body;
  if (!rawBody || typeof rawBody !== 'object') {
    throw new Error('FAIL-CLOSED (REV13): body must be an object for fam "' + fam + '"');
  }
  const o = deepCleanClone(rawBody);
  const directModel = normalizeDirectModel(fam, input.model || o.model);
  const convId = String(input.conv_id || '');
  const stage = String(input.stage || '');

  if (fam === 'openai') {
    const msgs = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const cleanMsgs = msgs.map(m => ({ role: m.role === 'model' ? 'assistant' : m.role, content: flattenContent(m.content) }));
    const req = {
      model: directModel,
      messages: cleanMsgs,
      max_completion_tokens: o.max_completion_tokens != null
        ? o.max_completion_tokens
        : (o.max_tokens != null ? o.max_tokens : (o.generationConfig && o.generationConfig.maxOutputTokens != null ? o.generationConfig.maxOutputTokens : 8192))
    };
    if (o.response_format) req.response_format = o.response_format;
    const rawCk = String(input.cache_key || o.prompt_cache_key || convId || ('odv1:' + (stage || 'call')));
    req.prompt_cache_key = rawCk.slice(0, 64);
    req.prompt_cache_retention = '24h';
    // Temperature intentionally omitted on direct OpenAI reasoning models (prevents HTTP 400).
    return { fam, model: directModel, req_body: req };
  }

  if (fam === 'gemini') {
    if (Array.isArray(o.contents)) {
      const genCfg = Object.assign({}, o.generationConfig || {});
      for (const k of Array.from(FORBIDDEN_04_KEYS)) delete genCfg[k];
      const contents = o.contents.map(c => ({
        role: c && c.role === 'assistant' ? 'model' : (c && c.role ? c.role : 'user'),
        parts: Array.isArray(c && c.parts) ? c.parts.map(p => ({ text: String((p && p.text) || '') })) : [{ text: flattenContent(c && c.content) }]
      }));
      const req = {};
      if (o.systemInstruction) req.systemInstruction = o.systemInstruction;
      req.contents = contents;
      if (Object.keys(genCfg).length) req.generationConfig = genCfg;
      return { fam, model: directModel, req_body: req };
    }
    const msgs = Array.isArray(o.messages) ? o.messages : [];
    const sysParts = [];
    const contents = [];
    for (const m of msgs) {
      if (!m) continue;
      const txt = flattenContent(m.content);
      if (m.role === 'system') {
        if (txt) sysParts.push(txt);
        continue;
      }
      const gRole = m.role === 'assistant' || m.role === 'model' ? 'model' : 'user';
      if (contents.length && contents[contents.length - 1].role === gRole) {
        contents[contents.length - 1].parts.push({ text: txt });
      } else {
        contents.push({ role: gRole, parts: [{ text: txt }] });
      }
    }
    if (!contents.length) contents.push({ role: 'user', parts: [{ text: '' }] });
    if (contents[0].role !== 'user') contents.unshift({ role: 'user', parts: [{ text: '(continue)' }] });
    const genCfg = {};
    if (typeof o.temperature === 'number') genCfg.temperature = o.temperature;
    const maxTok = o.max_completion_tokens != null ? o.max_completion_tokens : o.max_tokens;
    if (maxTok != null) genCfg.maxOutputTokens = maxTok;
    if (o.response_format && o.response_format.type === 'json_object') genCfg.responseMimeType = 'application/json';
    const req = {};
    if (sysParts.length) req.systemInstruction = { parts: [{ text: sysParts.join('\\n\\n') }] };
    req.contents = contents;
    if (Object.keys(genCfg).length) req.generationConfig = genCfg;
    return { fam, model: directModel, req_body: req };
  }

  if (fam === 'anthropic') {
    const isDebater = /^(?:d|c)[1-4](?:b)?\\b/i.test(stage);
    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const sysTexts = [];
    const nonSys = [];
    for (const m of msgsIn) {
      if (!m) continue;
      if (m.role === 'system') sysTexts.push(flattenContent(m.content));
      else nonSys.push(m);
    }
    let sysOut = o.system;
    if (sysOut === undefined && sysTexts.length) {
      const cc = isDebater ? { type: 'ephemeral' } : { type: 'ephemeral', ttl: '1h' };
      sysOut = [{ type: 'text', text: sysTexts.join('\\n\\n'), cache_control: cc }];
    }
    const cleanedMsgs = [];
    for (const m of nonSys) {
      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';
      let content = m.content;
      if (Array.isArray(content)) {
        content = content.map(b => {
          if (typeof b === 'string') return { type: 'text', text: b };
          const nb = Object.assign({}, b);
          if (nb.type == null) nb.type = 'text';
          return nb;
        });
      } else {
        content = String(content == null ? '' : content);
      }
      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {
        const prev = cleanedMsgs[cleanedMsgs.length - 1];
        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];
        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];
        prev.content = prevArr.concat(curArr);
      } else {
        cleanedMsgs.push({ role, content });
      }
    }
    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });
    if (sysOut !== undefined) sanitizeAnthropicBreakpoints(sysOut, cleanedMsgs);
    else sanitizeAnthropicBreakpoints(null, cleanedMsgs);
    const req = {
      model: directModel,
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)
    };
    if (sysOut !== undefined) req.system = sysOut;
    req.messages = cleanedMsgs;
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    return { fam, model: directModel, req_body: req };
  }

  if (fam === 'grok' || fam === 'deepseek' || fam === 'mimo') {
    const msgs = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const req = {
      model: directModel,
      messages: msgs.map(m => ({ role: m.role === 'model' ? 'assistant' : m.role, content: flattenContent(m.content) })),
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)
    };
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    if (o.response_format) req.response_format = o.response_format;
    return { fam, model: directModel, req_body: req };
  }

  // OpenRouter unified WRAPPER_V1 fallback (meta/, qwen/, google/, anthropic/; excludes openai/)
  const req = Object.assign({}, o, { model: directModel });
  delete req.prompt_cache_key;
  delete req.prompt_cache_retention;
  if (!req.session_id && convId) req.session_id = convId.slice(0, 64);
  if (/^z-ai\\//.test(directModel)) {
    req.provider = { order: ['z-ai'], allow_fallbacks: false };
  }
  if (/^(?:meta|qwen|google|anthropic)\\//.test(directModel) && Array.isArray(req.messages)) {
    let longestIdx = -1, longestLen = 0;
    req.messages.forEach((m, i) => {
      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {
        longestLen = m.content.length;
        longestIdx = i;
      }
    });
    let marks = 0;
    req.messages = req.messages.map((m, i) => {
      if (!m) return m;
      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      if (i === longestIdx && typeof m.content === 'string' && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      return m;
    });
  }
  return { fam: 'openrouter', model: directModel, req_body: req };
}
`;

const SHARED_NORMALIZER_JS = `
function normalizeEnvelope(j, fallbackModel) {
  if (!j || typeof j !== 'object') return { error: { message: 'empty response object' } };
  if (j.error) return j;
  const out = Object.assign({}, j);
  if (!out.model) {
    if (out.modelVersion) out.model = out.modelVersion;
    else if (fallbackModel) out.model = fallbackModel;
  }
  if (!Array.isArray(out.choices) || !out.choices.length) {
    if (Array.isArray(out.candidates) && out.candidates.length) {
      const c0 = out.candidates[0] || {};
      const parts = (c0.content && Array.isArray(c0.content.parts)) ? c0.content.parts : [];
      const text = parts.filter(p => p && !p.thought).map(p => String(p.text || '')).join('');
      const frRaw = String(c0.finishReason || 'STOP').toUpperCase();
      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());
      out.choices = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: fr }];
    } else if (Array.isArray(out.content)) {
      const text = out.content.filter(b => b && b.type === 'text').map(b => String(b.text || '')).join('');
      const sr = String(out.stop_reason || 'end_turn');
      const fr = sr === 'end_turn' ? 'stop' : (sr === 'max_tokens' ? 'length' : sr);
      out.choices = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: fr }];
    }
  }
  return out;
}
`;

function httpCredSpec(fam) {
  if (fam === 'anthropic') {
    return {
      url: 'https://api.anthropic.com/v1/messages',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'anthropicApi',
      credentials: { anthropicApi: { id: 'rGnzgJBTBRDmDPA4', name: 'Anthropic key' } },
      extraHeaders: [{ name: 'anthropic-version', value: '2023-06-01' }]
    };
  }
  if (fam === 'openai') {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      credentials: { httpHeaderAuth: { id: 'dA6k9ZaS4cl8JimR', name: 'OpenAI Key' } },
      extraHeaders: []
    };
  }
  if (fam === 'gemini') {
    return {
      url: "={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + String($json.model || '').replace(/^models\\//, '') + ':generateContent' }}",
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      credentials: { httpHeaderAuth: { id: '81PQ7Yd7S5c2ezLr', name: 'Gemini API Key' } },
      extraHeaders: []
    };
  }
  if (fam === 'grok') {
    return {
      url: 'https://api.x.ai/v1/chat/completions',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      credentials: { httpHeaderAuth: { id: '2bQmRJpPY4najNac', name: 'Grok API Key' } },
      extraHeaders: [{ name: 'x-grok-conv-id', value: '={{ $json.conv_id || "" }}' }]
    };
  }
  if (fam === 'deepseek') {
    return {
      url: 'https://api.deepseek.com/v1/chat/completions',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      credentials: { httpHeaderAuth: { id: 'R3waesZPK7vpsV8E', name: 'DeepSeek Key' } },
      extraHeaders: []
    };
  }
  if (fam === 'mimo') {
    return {
      url: 'https://api.xiaomimimo.com/v1/chat/completions',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      credentials: { httpHeaderAuth: { id: 'ccfYSDcnTVvKUTRk', name: 'MiMo-V2.6-Pro' } },
      extraHeaders: []
    };
  }
  return {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    authentication: 'genericCredentialType',
    genericAuthType: 'httpHeaderAuth',
    credentials: { httpHeaderAuth: { id: '3KOXDCYCjkii6i56', name: 'OpenRouter' } },
    extraHeaders: [{ name: 'x-grok-conv-id', value: '={{ $json.conv_id || "" }}' }]
  };
}

function makeDirectHttpNode(name, fam, pos, bodyExpr = '={{ $json.req_body }}', existingId = null) {
  const spec = httpCredSpec(fam);
  const params = {
    method: 'POST',
    url: spec.url,
    authentication: spec.authentication,
    sendBody: true,
    specifyBody: 'json',
    jsonBody: bodyExpr,
    options: { timeout: 900000 }
  };
  if (spec.genericAuthType) params.genericAuthType = spec.genericAuthType;
  if (spec.nodeCredentialType) params.nodeCredentialType = spec.nodeCredentialType;
  if (spec.extraHeaders.length) {
    params.sendHeaders = true;
    params.specifyHeaders = 'keypair';
    params.headerParameters = { parameters: spec.extraHeaders };
  }
  return {
    parameters: params,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    position: pos,
    id: existingId || crypto.randomUUID(),
    name,
    credentials: spec.credentials,
    onError: 'continueRegularOutput'
  };
}

function makeDirectSubworkflowExecuteNode(baseNode, { famExpr, modelExpr, bodyExpr, cacheKeyExpr, convIdExpr, stageExpr }) {
  return {
    parameters: {
      workflowId: { __rl: true, mode: 'id', value: '__DIRECT_LLM_WF_ID__' },
      workflowInputs: {
        mappingMode: 'defineBelow',
        value: {
          fam: famExpr,
          model: modelExpr,
          body: bodyExpr,
          cache_key: cacheKeyExpr,
          conv_id: convIdExpr,
          stage: stageExpr
        },
        matchingColumns: [],
        attemptToConvertTypes: false,
        convertFieldsToString: false,
        schema: [
          { id: 'fam', displayName: 'fam', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'model', displayName: 'model', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'body', displayName: 'body', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'any', removed: false },
          { id: 'cache_key', displayName: 'cache_key', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'conv_id', displayName: 'conv_id', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false },
          { id: 'stage', displayName: 'stage', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false }
        ]
      },
      mode: 'each',
      options: { waitForSubWorkflow: true }
    },
    type: 'n8n-nodes-base.executeWorkflow',
    typeVersion: 1.2,
    position: baseNode.position,
    id: baseNode.id,
    name: baseNode.name,
    onError: 'continueRegularOutput'
  };
}

// ============================================================================
// 1. NEW SUBWORKFLOW: ODV1 Direct LLM Call
// ============================================================================
function buildDirectLlmWorkflow() {
  const ROUTE_FAMS = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];
  const trigger = {
    parameters: {
      inputSource: 'workflowInputs',
      workflowInputs: {
        values: [
          { name: 'fam', type: 'string' },
          { name: 'model', type: 'string' },
          { name: 'body', type: 'any' },
          { name: 'cache_key', type: 'string' },
          { name: 'conv_id', type: 'string' },
          { name: 'stage', type: 'string' }
        ]
      }
    },
    type: 'n8n-nodes-base.executeWorkflowTrigger',
    typeVersion: 1.1,
    position: [0, 300],
    id: crypto.randomUUID(),
    name: 'Direct LLM In'
  };

  const prepare = {
    parameters: {
      jsCode: SHARED_SANITIZER_JS + `
const ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];
return $input.all().map(it => {
  const j = (it && it.json) || {};
  const res = sanitizeRequest({
    fam: j.fam,
    model: j.model,
    body: j.body,
    cache_key: j.cache_key,
    conv_id: j.conv_id,
    stage: j.stage
  });
  return {
    json: {
      fam: res.fam,
      model: res.model,
      route_idx: ORDER.indexOf(res.fam),
      conv_id: String(j.conv_id || ''),
      stage: String(j.stage || ''),
      req_body: res.req_body
    }
  };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [260, 300],
    id: crypto.randomUUID(),
    name: 'Prepare Direct Request'
  };

  const router = {
    parameters: {
      mode: 'expression',
      numberOutputs: 7,
      output: '={{ $json.route_idx }}'
    },
    type: 'n8n-nodes-base.switch',
    typeVersion: 3.2,
    position: [520, 300],
    id: crypto.randomUUID(),
    name: 'Direct Route'
  };

  const httpNodes = ROUTE_FAMS.map((fam, idx) =>
    makeDirectHttpNode('Direct Call ' + fam, fam, [800, 60 + idx * 110])
  );

  const normalizer = {
    parameters: {
      jsCode: SHARED_NORMALIZER_JS + `
let prepList = [];
try { prepList = $('Prepare Direct Request').all(); } catch (e) { prepList = []; }
return $input.all().map((it, i) => {
  let req = null;
  try { req = $('Prepare Direct Request').itemMatching(i).json; } catch (e) {
    req = (prepList[i] && prepList[i].json) || (prepList[0] && prepList[0].json) || {};
  }
  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [1100, 300],
    id: crypto.randomUUID(),
    name: 'Normalize Direct Response'
  };

  const connections = {
    'Direct LLM In': { main: [[{ node: 'Prepare Direct Request', type: 'main', index: 0 }]] },
    'Prepare Direct Request': { main: [[{ node: 'Direct Route', type: 'main', index: 0 }]] },
    'Direct Route': {
      main: ROUTE_FAMS.map(fam => [{ node: 'Direct Call ' + fam, type: 'main', index: 0 }])
    }
  };
  for (const fam of ROUTE_FAMS) {
    connections['Direct Call ' + fam] = { main: [[{ node: 'Normalize Direct Response', type: 'main', index: 0 }]] };
  }

  const wf = {
    name: 'ODV1 Direct LLM Call',
    active: false,
    nodes: [trigger, prepare, router, ...httpNodes, normalizer],
    connections,
    settings: {
      errorWorkflow: 'v02XXRlIhoHzMTjJ',
      executionOrder: 'v1',
      callerPolicy: 'workflowsFromSameOwner',
      availableInMCP: true
    },
    staticData: null,
    pinData: {},
    tags: [{ name: 'subworkflow' }, { name: 'odv1' }]
  };
  assertNoAdjacentBracesInExpr(wf, 'wf_direct_llm_call_rev13');
  return wf;
}

// ============================================================================
// 2. PPJ: WALL-2024 Panel Judge Call (Y1VIsNB6KBrs1znP)
// ============================================================================
function buildPpjCandidate() {
  const basePath = path.join(LIVE, 'wf_ppj_Y1VIsNB6KBrs1znP.json');
  const orig = readJson(basePath);
  const wf = JSON.parse(JSON.stringify(orig));
  wf.settings = Object.assign({}, wf.settings || {}, { availableInMCP: true });

  const PPJ_FAMS = ['deepseek', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'anthropic'];
  const webhookNode = wf.nodes.find(n => n.name === 'Panel Judge Call');
  const routeNode = wf.nodes.find(n => n.name === 'Provider Route');
  const callOrNode = wf.nodes.find(n => n.name === 'Call openrouter');
  const wrapNode = wf.nodes.find(n => n.name === 'Wrap');
  const storeNode = wf.nodes.find(n => n.name === 'Store Reply');
  const removedNode = wf.nodes.find(n => n.name === 'Provider Removed Reply');

  const prepareNode = {
    parameters: {
      jsCode: SHARED_SANITIZER_JS + `
const PPJ_ORDER = ['deepseek', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'anthropic'];
return $input.all().map(it => {
  const raw = (it && it.json) || {};
  const q = raw.body || {};
  const prov = String(q.ppj_provider || '').trim().toLowerCase();
  const famAlias = prov === 'google' ? 'gemini' : (prov === 'xai' || prov === 'x-ai') ? 'grok' : prov === 'xiaomi' ? 'mimo' : prov;
  const route_idx = PPJ_ORDER.indexOf(famAlias);
  if (route_idx < 0 || !q.body || typeof q.body !== 'object') {
    return {
      json: {
        fam: famAlias || 'unknown',
        route_idx: -1,
        ppj_provider: prov,
        ppj_slot: q.ppj_slot,
        conv_id: q.conv_id || ''
      }
    };
  }
  const cacheKey = String(q.cache_key || (q.run_token ? (q.run_token + ':judge:' + (q.seat || ('slot' + (q.ppj_slot || 0)))) : (q.conv_id || 'odv1:ppj'))).slice(0, 64);
  const res = sanitizeRequest({
    fam: famAlias,
    model: q.body.model,
    body: q.body,
    cache_key: cacheKey,
    conv_id: q.conv_id || '',
    stage: 'ppj_slot_' + String(q.ppj_slot || '')
  });
  return {
    json: {
      fam: res.fam,
      model: res.model,
      route_idx,
      conv_id: q.conv_id || '',
      req_body: res.req_body,
      ppj_nonce: q.ppj_nonce,
      ppj_slot: q.ppj_slot,
      ppj_provider: q.ppj_provider,
      seat: q.seat || null
    }
  };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [360, 300],
    id: crypto.randomUUID(),
    name: 'Prepare PPJ Request'
  };

  routeNode.position = [540, 300];
  routeNode.parameters = {
    mode: 'expression',
    numberOutputs: 7,
    output: '={{ $json.route_idx }}',
    fallbackOutput: 'extra'
  };
  routeNode.options = undefined;

  const httpNodes = PPJ_FAMS.map((fam, idx) => {
    const existingId = fam === 'openrouter' && callOrNode ? callOrNode.id : null;
    const node = makeDirectHttpNode('Call ' + fam, fam, [780, -40 + idx * 105], '={{ $json.req_body }}', existingId);
    if (fam === 'grok' || fam === 'openrouter') {
      node.parameters.headerParameters = {
        parameters: [{ name: 'x-grok-conv-id', value: "={{ $('Panel Judge Call').first().json.body.conv_id || $json.conv_id || '' }}" }]
      };
    }
    return node;
  });

  removedNode.position = [780, 740];
  removedNode.parameters.jsCode =
    "const q=$('Panel Judge Call').first().json.body||{};\n" +
    "return [{json:{error:{message:'FAIL-CLOSED (REV13): panel slot '+q.ppj_slot+' was routed to unknown provider '+String(q.ppj_provider)+'. Allowed: deepseek, openai, gemini, grok, mimo, openrouter, anthropic.'}}}];";

  wrapNode.position = [1040, 300];
  wrapNode.parameters.jsCode = SHARED_NORMALIZER_JS + `
const q = $('Panel Judge Call').first().json.body || {};
let prep = {};
try { prep = $('Prepare PPJ Request').first().json || {}; } catch (e) { prep = {}; }
const j = $json || {};
const pe = e => {
  const o = { message: String((typeof e === 'string') ? e : ((e && (e.message || e.description)) || JSON.stringify(e))) };
  if (e && typeof e === 'object') {
    for (const f of Object.keys(e)) if (e[f] != null && typeof e[f] !== 'object' && !(f in o)) o[f] = e[f];
    for (const f of ['name', 'description', 'httpCode', 'status', 'statusCode', 'code']) if (e[f] != null && typeof e[f] !== 'object') o[f] = e[f];
  }
  return o;
};
const response = j.error
  ? Object.assign({}, j, { error: pe(j.error) })
  : normalizeEnvelope(j, prep.model || (q.body && q.body.model));
return [{ json: { payload: { nonce: q.ppj_nonce, slot: q.ppj_slot, provider: q.ppj_provider, seat: q.seat || null, response_text: JSON.stringify(response) } } }];
`;

  wf.nodes = [webhookNode, prepareNode, routeNode, ...httpNodes, removedNode, wrapNode, storeNode];
  wf.connections = {
    'Panel Judge Call': { main: [[{ node: 'Prepare PPJ Request', type: 'main', index: 0 }]] },
    'Prepare PPJ Request': { main: [[{ node: 'Provider Route', type: 'main', index: 0 }]] },
    'Provider Route': {
      main: [
        ...PPJ_FAMS.map(fam => [{ node: 'Call ' + fam, type: 'main', index: 0 }]),
        [{ node: 'Provider Removed Reply', type: 'main', index: 0 }]
      ]
    },
    'Provider Removed Reply': { main: [[{ node: 'Wrap', type: 'main', index: 0 }]] },
    Wrap: { main: [[{ node: 'Store Reply', type: 'main', index: 0 }]] }
  };
  for (const fam of PPJ_FAMS) {
    wf.connections['Call ' + fam] = { main: [[{ node: 'Wrap', type: 'main', index: 0 }]] };
  }

  assertNoAdjacentBracesInExpr(wf, 'wf_ppj_rev13_candidate');
  const outPath = path.join(CAND, 'wf_ppj_rev13_candidate.json');
  writeCleanJson(outPath, wf);

  const rev = {
    package: 'REV13-COST-DIRECT',
    workflow: orig.id,
    name: orig.name,
    base_file: 'live_snapshots/wf_ppj_Y1VIsNB6KBrs1znP.json',
    base_file_sha256: sha256File(basePath),
    cand_file: 'candidate/wf_ppj_rev13_candidate.json',
    cand_file_sha256: sha256File(outPath),
    base_snapshot: orig
  };
  writeCleanJson(path.join(CAND, 'revert_ppj_rev13.json'), rev);
}

// ============================================================================
// 3. CURE: ODV1 Cure Call (c7366RPLb8vdMQg6)
// ============================================================================
function buildCureCandidate() {
  const basePath = path.join(LIVE, 'wf_cure_c7366RPLb8vdMQg6.json');
  const orig = readJson(basePath);
  const wf = JSON.parse(JSON.stringify(orig));

  const inNode = wf.nodes.find(n => n.name === 'Cure Call In');
  const routeNode = wf.nodes.find(n => n.name === 'Cure Call Route');
  const callOrNode = wf.nodes.find(n => n.name === 'Cure Call openrouter');
  const skipNode = wf.nodes.find(n => n.name === 'Skip Return');
  const removedNode = wf.nodes.find(n => n.name === 'Provider Removed Stop');

  // Index contract: 0=deepseek, 1=openai, 2=gemini, 3=grok, 4=mimo, 5=openrouter, 6=skip, 7=anthropic
  const IDX_FAM = { 0: 'deepseek', 1: 'openai', 2: 'gemini', 3: 'grok', 4: 'mimo', 5: 'openrouter', 7: 'anthropic' };

  const prepareNode = {
    parameters: {
      jsCode: SHARED_SANITIZER_JS + `
const CURE_MAP = { 0: 'deepseek', 1: 'openai', 2: 'gemini', 3: 'grok', 4: 'mimo', 5: 'openrouter', 7: 'anthropic' };
return $input.all().map(it => {
  const raw = (it && it.json) || {};
  const r = Number(raw.route);
  if (r === 6) {
    return { json: { route_idx: 6, item: raw.item, conv_id: 'odv1-' + String(raw.parent_exec || '') } };
  }
  const fam = CURE_MAP[r];
  if (!fam || !raw.body || typeof raw.body !== 'object') {
    return { json: { route_idx: -1, item: raw.item, fam: String(raw.route) } };
  }
  const itemObj = raw.item && typeof raw.item === 'object' ? raw.item : {};
  const cureObj = itemObj.cure || itemObj.fum || {};
  const runToken = String(itemObj.run_token || cureObj.run_token || raw.parent_exec || 'odv1');
  const seat = String(cureObj.seat || itemObj.seat || 'judge');
  const convId = 'odv1-' + String(raw.parent_exec || '');
  const res = sanitizeRequest({
    fam,
    model: raw.body.model,
    body: raw.body,
    cache_key: runToken + ':judge:' + seat,
    conv_id: convId,
    stage: 'cure'
  });
  return {
    json: {
      route_idx: r,
      fam: res.fam,
      model: res.model,
      conv_id: convId,
      req_body: res.req_body,
      item: raw.item
    }
  };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [120, 0],
    id: crypto.randomUUID(),
    name: 'Prepare Cure Request'
  };

  routeNode.position = [320, 0];
  routeNode.parameters = {
    mode: 'expression',
    numberOutputs: 8,
    output: '={{ $json.route_idx }}',
    fallbackOutput: 'extra'
  };

  const httpNodes = [];
  for (const [idxStr, fam] of Object.entries(IDX_FAM)) {
    const idx = Number(idxStr);
    const existingId = fam === 'openrouter' && callOrNode ? callOrNode.id : null;
    const node = makeDirectHttpNode('Cure Call ' + fam, fam, [580, -240 + idx * 90], '={{ $json.req_body }}', existingId);
    if (fam === 'grok' || fam === 'openrouter') {
      node.parameters.headerParameters = {
        parameters: [{ name: 'x-grok-conv-id', value: '={{ $json.conv_id || "" }}' }]
      };
    }
    httpNodes.push({ idx, fam, node });
  }

  skipNode.position = [580, 300];
  removedNode.position = [580, 520];
  removedNode.parameters.jsCode =
    "const f=$input.all().map(it=>{const j=(it.json&&it.json.item)||{};const c=j.call||j.cure||j;return String(c.fam||c.family||'?')+' '+String(c.model||c.api_model||'')+' route='+String(it.json&&it.json.fam);}).join('; ');\n" +
    "throw new Error('FAIL-CLOSED (REV13): invalid cure route in ODV1 Cure Call: '+f);";

  const normNode = {
    parameters: {
      jsCode: SHARED_NORMALIZER_JS + `
let prepList = [];
try { prepList = $('Prepare Cure Request').all(); } catch (e) { prepList = []; }
return $input.all().map((it, i) => {
  let req = null;
  try { req = $('Prepare Cure Request').itemMatching(i).json; } catch (e) {
    req = (prepList[i] && prepList[i].json) || (prepList[0] && prepList[0].json) || {};
  }
  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [860, 0],
    id: crypto.randomUUID(),
    name: 'Normalize Cure Response'
  };

  wf.nodes = [inNode, prepareNode, routeNode, ...httpNodes.map(x => x.node), skipNode, removedNode, normNode];
  const switchOutputs = [];
  for (let i = 0; i < 8; i++) {
    if (i === 6) switchOutputs.push([{ node: 'Skip Return', type: 'main', index: 0 }]);
    else switchOutputs.push([{ node: 'Cure Call ' + IDX_FAM[i], type: 'main', index: 0 }]);
  }
  switchOutputs.push([{ node: 'Provider Removed Stop', type: 'main', index: 0 }]);

  wf.connections = {
    'Cure Call In': { main: [[{ node: 'Prepare Cure Request', type: 'main', index: 0 }]] },
    'Prepare Cure Request': { main: [[{ node: 'Cure Call Route', type: 'main', index: 0 }]] },
    'Cure Call Route': { main: switchOutputs }
  };
  for (const h of httpNodes) {
    wf.connections[h.node.name] = { main: [[{ node: 'Normalize Cure Response', type: 'main', index: 0 }]] };
  }

  assertNoAdjacentBracesInExpr(wf, 'wf_cure_rev13_candidate');
  const outPath = path.join(CAND, 'wf_cure_rev13_candidate.json');
  writeCleanJson(outPath, wf);

  const rev = {
    package: 'REV13-COST-DIRECT',
    workflow: orig.id,
    name: orig.name,
    base_file: 'live_snapshots/wf_cure_c7366RPLb8vdMQg6.json',
    base_file_sha256: sha256File(basePath),
    cand_file: 'candidate/wf_cure_rev13_candidate.json',
    cand_file_sha256: sha256File(outPath),
    base_snapshot: orig
  };
  writeCleanJson(path.join(CAND, 'revert_cure_rev13.json'), rev);
}

// ============================================================================
// 4. EARLY ALT: WALL-2024 Early Alternate (SX4ZWtgHNs96uBOo)
// ============================================================================
function buildEarlyAltCandidate() {
  const basePath = path.join(LIVE, 'wf_early_alt_SX4ZWtgHNs96uBOo.json');
  const orig = readJson(basePath);
  const wf = JSON.parse(JSON.stringify(orig));
  const EA_FAMS = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];

  const inNode = wf.nodes.find(n => n.name === 'Early Alternate In');
  const callOrNode = wf.nodes.find(n => n.name === 'Early Alternate Call openrouter');
  const shapeNode = wf.nodes.find(n => n.name === 'Early Alternate Shape');
  const recordNode = wf.nodes.find(n => n.name === 'Record Early Alternate');

  const prepareNode = {
    parameters: {
      jsCode: SHARED_SANITIZER_JS + `
const EA_ORDER = ['anthropic', 'openai', 'gemini', 'grok', 'mimo', 'openrouter', 'deepseek'];
return $input.all().map(it => {
  const raw = (it && it.json) || {};
  const alt = raw.alt || {};
  const early = raw.early || {};
  const body = alt.body_sent || alt.body || {};
  const model = alt.api_model || early.api_model || body.model || '';
  const fam = normalizeFam(alt.fam, model);
  const route_idx = EA_ORDER.indexOf(fam);
  const convId = 'odv1-' + String(early.exec || '');
  const seat = String(alt.pool_seat || alt.seat || early.alt_seat || 'early');
  const cacheKey = String(early.run_token || 'odv1') + ':judge:' + seat;
  const res = sanitizeRequest({
    fam,
    model,
    body,
    cache_key: cacheKey,
    conv_id: convId,
    stage: 'early_alt'
  });
  return {
    json: {
      fam: res.fam,
      model: res.model,
      route_idx,
      conv_id: convId,
      req_body: res.req_body,
      __early: early
    }
  };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [180, 0],
    id: crypto.randomUUID(),
    name: 'Prepare Early Alt Request'
  };

  const routeNode = {
    parameters: {
      mode: 'expression',
      numberOutputs: 7,
      output: '={{ $json.route_idx }}'
    },
    type: 'n8n-nodes-base.switch',
    typeVersion: 3.2,
    position: [380, 0],
    id: crypto.randomUUID(),
    name: 'Early Alt Route'
  };

  const httpNodes = EA_FAMS.map((fam, idx) => {
    const existingId = fam === 'openrouter' && callOrNode ? callOrNode.id : null;
    const nodeName = fam === 'openrouter' ? 'Early Alternate Call openrouter' : ('Early Alt Call ' + fam);
    const node = makeDirectHttpNode(nodeName, fam, [620, -240 + idx * 90], '={{ $json.req_body }}', existingId);
    if (fam === 'grok' || fam === 'openrouter') {
      node.parameters.headerParameters = {
        parameters: [{ name: 'x-grok-conv-id', value: '={{ $json.conv_id || "" }}' }]
      };
    }
    return node;
  });

  const normNode = {
    parameters: {
      jsCode: SHARED_NORMALIZER_JS + `
let prepList = [];
try { prepList = $('Prepare Early Alt Request').all(); } catch (e) { prepList = []; }
return $input.all().map((it, i) => {
  let req = null;
  try { req = $('Prepare Early Alt Request').itemMatching(i).json; } catch (e) {
    req = (prepList[i] && prepList[i].json) || (prepList[0] && prepList[0].json) || {};
  }
  const out = normalizeEnvelope((it && it.json) || {}, req && req.model);
  if (req && req.__early) out.__early = req.__early;
  return { json: out };
});
`
    },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [880, 0],
    id: crypto.randomUUID(),
    name: 'Normalize Early Alt Response'
  };

  shapeNode.position = [1100, 0];
  shapeNode.parameters.jsCode = `
let IN = [];
try { IN = $('Early Alternate In').all(); } catch (e) { IN = []; }
return $input.all().map((x, i) => {
  const jRaw = (x && x.json) || {};
  const e = jRaw.__early || (IN[i] && IN[i].json && IN[i].json.early) || {};
  const j = Object.assign({}, jRaw);
  delete j.__early;
  const err = j.error
    ? String(typeof j.error === 'string' ? j.error : (j.error.message || JSON.stringify(j.error))).slice(0, 500)
    : ((Array.isArray(j.choices) && j.choices.length) ? null : 'no choices in the reply');
  return {
    json: {
      p_run_token: e.run_token || null,
      p_seat_for: e.seat_for || null,
      p_alt_seat: e.alt_seat || null,
      p_api_model: e.api_model || null,
      p_payload_sha: e.payload_sha || null,
      p_reply: err ? null : j,
      p_error: err,
      p_ms: null
    }
  };
});
`;
  recordNode.position = [1320, 0];

  wf.nodes = [inNode, prepareNode, routeNode, ...httpNodes, normNode, shapeNode, recordNode];
  wf.connections = {
    'Early Alternate In': { main: [[{ node: 'Prepare Early Alt Request', type: 'main', index: 0 }]] },
    'Prepare Early Alt Request': { main: [[{ node: 'Early Alt Route', type: 'main', index: 0 }]] },
    'Early Alt Route': {
      main: httpNodes.map(h => [{ node: h.name, type: 'main', index: 0 }])
    },
    'Normalize Early Alt Response': { main: [[{ node: 'Early Alternate Shape', type: 'main', index: 0 }]] },
    'Early Alternate Shape': { main: [[{ node: 'Record Early Alternate', type: 'main', index: 0 }]] }
  };
  for (const h of httpNodes) {
    wf.connections[h.name] = { main: [[{ node: 'Normalize Early Alt Response', type: 'main', index: 0 }]] };
  }

  assertNoAdjacentBracesInExpr(wf, 'wf_early_alt_rev13_candidate');
  const outPath = path.join(CAND, 'wf_early_alt_rev13_candidate.json');
  writeCleanJson(outPath, wf);

  const rev = {
    package: 'REV13-COST-DIRECT',
    workflow: orig.id,
    name: orig.name,
    base_file: 'live_snapshots/wf_early_alt_SX4ZWtgHNs96uBOo.json',
    base_file_sha256: sha256File(basePath),
    cand_file: 'candidate/wf_early_alt_rev13_candidate.json',
    cand_file_sha256: sha256File(outPath),
    base_snapshot: orig
  };
  writeCleanJson(path.join(CAND, 'revert_early_alt_rev13.json'), rev);
}

// ============================================================================
// 5. CHILD 1: ODV1 Alternate Pass (MqQHRl7mQQ0z8QdT)
// ============================================================================
function buildChild1Candidate() {
  const basePath = path.join(LIVE, 'wf_child_rev7_readback.json');
  const orig = readJson(basePath);
  const wf = JSON.parse(JSON.stringify(orig));
  const changedNodes = [];

  function saveRevertNode(n) {
    changedNodes.push({ name: n.name, id: n.id, original: JSON.parse(JSON.stringify(n)) });
  }

  const FAM_EXPR_HELPER =
    "((f,m)=>{f=String(f||'').trim().toLowerCase();if(f==='google')return 'gemini';if(f==='xai'||f==='x-ai')return 'grok';if(f==='xiaomi')return 'mimo';if(f)return f;m=String(m||'').trim().toLowerCase();if(/^anthropic\\/|^claude-/.test(m))return 'anthropic';if(/^openai\\/|^gpt-/.test(m))return 'openai';if(/^(?:google\\/|models\\/)?gemini-/.test(m))return 'gemini';if(/^(?:x-ai\\/)?grok-/.test(m))return 'grok';if(/^(?:deepseek\\/)?deepseek-/.test(m))return 'deepseek';if(/^(?:xiaomi\\/)?mimo-/.test(m))return 'mimo';return 'openrouter';})";

  const CURE_ROUTE_EXPR =
    "={{ ((skip,f,m)=>{if(skip)return 6;const fam=" + FAM_EXPR_HELPER + "(f,m);const i=['deepseek','openai','gemini','grok','mimo','openrouter','__skip__','anthropic'].indexOf(fam);return i>=0?i:5;})";

  const RUN_TOKEN_EXPR =
    "($('Alternate Pass In').first().json.pass && $('Alternate Pass In').first().json.pass.sa && $('Alternate Pass In').first().json.pass.sa.run_token || 'odv1')";

  const CONV_ID_EXPR = "={{ 'odv1-' + $('Alternate Pass Check').first().json.parent_exec }}";

  function replaceNode(name, nextNode) {
    const idx = wf.nodes.findIndex(n => n.name === name);
    if (idx < 0) throw new Error('Child 1 missing expected node: ' + name);
    saveRevertNode(wf.nodes[idx]);
    wf.nodes[idx] = nextNode;
  }

  // A. R2 Alternate Call openrouter -> Direct LLM Subworkflow
  {
    const cur = wf.nodes.find(n => n.name === 'R2 Alternate Call openrouter');
    replaceNode(
      cur.name,
      makeDirectSubworkflowExecuteNode(cur, {
        famExpr: "={{ " + FAM_EXPR_HELPER + "($json.alt && $json.alt.fam, $json.alt && ($json.alt.api_model || ($json.alt.body && $json.alt.body.model))) }}",
        modelExpr: "={{ ($json.alt && ($json.alt.api_model || ($json.alt.body && $json.alt.body.model))) || '' }}",
        bodyExpr: "={{ $json.alt && ($json.alt.body || $json.alt.body_sent) }}",
        cacheKeyExpr: "={{ " + RUN_TOKEN_EXPR + " + ':judge:' + (($json.alt && ($json.alt.pool_seat || $json.alt.seat)) || 'r2') }}",
        convIdExpr: CONV_ID_EXPR,
        stageExpr: "={{ 'r2_alt:' + (($json.alt && $json.alt.seat) || 'alt') }}"
      })
    );
  }

  // B. R2 Alt Send Back Call / Gate Call / Late Gate Call -> Direct LLM Subworkflow
  for (const [name, stageTag, modelFallback] of [
    ['R2 Alt Send Back Call openrouter', 'r2_alt_sb', '$json.api_model || ($json.body && $json.body.model)'],
    ['R2 Alt Gate Call openrouter', 'r2_alt_gate', '$json.api_model || ($json.body && $json.body.model)'],
    ['R2 Alt Late Gate Call openrouter', 'r2_alt_late_gate', '$json.api_model || ($json.body && $json.body.model)']
  ]) {
    const cur = wf.nodes.find(n => n.name === name);
    replaceNode(
      cur.name,
      makeDirectSubworkflowExecuteNode(cur, {
        famExpr: "={{ " + FAM_EXPR_HELPER + "($json.fam, " + modelFallback + ") }}",
        modelExpr: "={{ " + modelFallback + " || '' }}",
        bodyExpr: "={{ $json.body }}",
        cacheKeyExpr: "={{ ($json.run_token || " + RUN_TOKEN_EXPR + ") + ':judge:' + ($json.seat || 'alt') }}",
        convIdExpr: CONV_ID_EXPR,
        stageExpr: stageTag
      })
    );
  }

  // C. Cure subworkflow routes in Child 1 (dynamic 0..7 instead of hardcoded 5)
  {
    const cur = wf.nodes.find(n => n.name === 'R2 Alternate Cure Call openrouter');
    saveRevertNode(cur);
    const next = JSON.parse(JSON.stringify(cur));
    next.parameters.workflowInputs.value.route =
      CURE_ROUTE_EXPR + "($json.cure && $json.cure.skip, $json.cure && $json.cure.fam, $json.cure && ($json.cure.model || ($json.cure.body && $json.cure.body.model))) }}";
    wf.nodes[wf.nodes.findIndex(n => n.name === cur.name)] = next;
  }
  {
    const cur = wf.nodes.find(n => n.name === 'FUM Call R2 Alternate openrouter');
    saveRevertNode(cur);
    const next = JSON.parse(JSON.stringify(cur));
    next.parameters.workflowInputs.value.route =
      CURE_ROUTE_EXPR + "(false, $json.fum && $json.fum.fam, $json.fum && ($json.fum.model || ($json.fum.body && $json.fum.body.model))) }}";
    wf.nodes[wf.nodes.findIndex(n => n.name === cur.name)] = next;
  }

  // D. Enforcer & Reread calls in Child 1 -> Direct LLM Subworkflow (gpt-6-luna on direct openai + 24h retention + REC516B)
  const REC516_SUBST_BODY_EXPR =
    "={{ (b=>{const RX=/\\[THE ROUNDS IN FULL: (\\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\\]\\n\\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('R2 Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL could not be put in the call (held '+(typeof r==='string'?r.length:'none')+' characters; the placeholder says '+m[1]+')');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});})($json.body) }}";

  for (const [name, stageTag, keySuffix] of [
    ['R2 Alt Judge Enforcer Call openrouter', 'r2_alt_je', ':enforcer'],
    ['R2 Alt Judge Enforcer Retry Call openrouter', 'r2_alt_je_retry', ':enforcer'],
    ['R2 Alt Judge Enforcer Resend Call openrouter', 'r2_alt_je_resend', ':enforcer'],
    ['R2 Alt Reread Call openrouter', 'r2_alt_reread', ':reread']
  ]) {
    const cur = wf.nodes.find(n => n.name === name);
    replaceNode(
      cur.name,
      makeDirectSubworkflowExecuteNode(cur, {
        famExpr: "={{ " + FAM_EXPR_HELPER + "($json.fam, $json.model || ($json.body && $json.body.model)) }}",
        modelExpr: "={{ ($json.body && $json.body.model) || $json.model || '' }}",
        bodyExpr: REC516_SUBST_BODY_EXPR,
        cacheKeyExpr: "={{ ($json.run_token || " + RUN_TOKEN_EXPR + ") + '" + keySuffix + "' }}",
        convIdExpr: CONV_ID_EXPR,
        stageExpr: stageTag
      })
    );
  }

  // E. R2 Lazy Accept Alt sub-chain between R2 Alternate Calls?[0] and R2 Alternate Call openrouter
  {
    const racIf = wf.nodes.find(n => n.name === 'R2 Alternate Calls?');
    if (!racIf) throw new Error('Child 1 missing R2 Alternate Calls?');
    const apo = wf.nodes.find(n => n.name === 'Alternate Pass Out');
    if (!apo) throw new Error('Child 1 missing Alternate Pass Out');
    saveRevertNode(apo);

    const pos = racIf.position || [11092, 2140];
    const checkNode = {
      parameters: {
        jsCode:
          "const items=$input.all();\n" +
          "const __pass=($('Alternate Pass In').first().json||{}).pass||{};\n" +
          "const __afNode=(__pass.h&&__pass.h['Accept Final']&&__pass.h['Accept Final'].ran&&Array.isArray(__pass.h['Accept Final'].items)&&__pass.h['Accept Final'].items[0])||{};\n" +
          "const AF=__afNode.acc||{seats:[]};\n" +
          "const POSTURE=(T=>{const __K='POSTURE Accept Build',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Build entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})(__pass.lib);\n" +
          "const todo=[];\n" +
          "items.forEach((it,idx)=>{const a=it.json&&it.json.alt;if(!a||a.skip)return;const s=a.pool_seat||a.seat;if(a.posture&&a.posture.placed)return;const ex=AF&&Array.isArray(AF.seats)?AF.seats.find(x=>x&&x.seat===s&&x.placed):null;if(ex)return;todo.push({alt_idx:idx,seat:s,fam:a.fam||'openrouter',api_model:a.api_model,body:{model:a.api_model,max_tokens:8000,messages:[{role:'user',content:POSTURE.PROMPT}]}});});\n" +
          "if(!todo.length)return [{json:{needs_accept:false,AF}}];\n" +
          "return todo.map(t=>({json:{needs_accept:true,...t,AF}}));"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] + 60, pos[1] - 180],
      id: crypto.randomUUID(),
      name: 'R2 Lazy Accept Alt Check'
    };
    const ifNode = {
      parameters: {
        conditions: {
          combinator: 'and',
          conditions: [{ id: crypto.randomUUID(), leftValue: '={{ $json.needs_accept === true }}', operator: { operation: 'true', singleValue: true, type: 'boolean' }, rightValue: '' }],
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 1 }
        },
        options: {}
      },
      type: 'n8n-nodes-base.if',
      typeVersion: 2,
      position: [pos[0] + 100, pos[1] - 180],
      id: crypto.randomUUID(),
      name: 'R2 Lazy Accept Alt Needed?'
    };
    const callNode = makeDirectSubworkflowExecuteNode(
      { id: crypto.randomUUID(), name: 'R2 Lazy Accept Alt Call', position: [pos[0] + 140, pos[1] - 260] },
      {
        famExpr: '={{ $json.fam }}',
        modelExpr: '={{ $json.api_model }}',
        bodyExpr: '={{ $json.body }}',
        cacheKeyExpr: '={{ ' + RUN_TOKEN_EXPR + " + ':accept:' + $json.seat }}",
        convIdExpr: CONV_ID_EXPR,
        stageExpr: 'r2_lazy_accept_alt'
      }
    );
    const mergeNode = {
      parameters: {
        jsCode:
          "const __pass=($('Alternate Pass In').first().json||{}).pass||{};\n" +
          "const POSTURE=(T=>{const __K='POSTURE Accept Check',a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 575: no POSTURE Accept Check entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);return T.slice(a+s,a+t);}).join(',')+']'):[];const src=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');return new Function(src+'\\nreturn POSTURE;')();})(__pass.lib);\n" +
          "const orig=$('R2 Alternate Build').all();\n" +
          "const chks=$('R2 Lazy Accept Alt Check').all().map(x=>x.json);\n" +
          "let reps=[];try{if($('R2 Lazy Accept Alt Call').isExecuted)reps=$('R2 Lazy Accept Alt Call').all().map(x=>x.json);}catch(e){reps=[];}\n" +
          "const bySeat={};\n" +
          "const af=chks[0]&&chks[0].AF&&Array.isArray(chks[0].AF.seats)?chks[0].AF.seats:[];\n" +
          "af.forEach(s=>{if(s&&s.seat&&s.placed)bySeat[s.seat]=s;});\n" +
          "chks.forEach((c,i)=>{if(!c.needs_accept)return;const r=reps[i]||{};const e=POSTURE.env(r);const chk=e.ok?POSTURE.check(e.text):{status:'ERROR',lines:{},faults:[]};bySeat[c.seat]={seat:c.seat,status:chk.status,placed:(chk.status==='ACCEPT'||chk.status==='HEDGE'),lines:chk.lines||{},exchange:[{role:'user',content:POSTURE.PROMPT},{role:'assistant',content:e.text||''}]};});\n" +
          "return orig.map(it=>{const j=JSON.parse(JSON.stringify(it.json));const a=j.alt;if(!a||a.skip||(a.posture&&a.posture.placed))return {json:j};const s=a.pool_seat||a.seat;const acc=bySeat[s];if(acc&&acc.placed&&Array.isArray(acc.exchange)){const b=a.body;if(Array.isArray(b.contents))b.contents=acc.exchange.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})).concat(b.contents);else if(Array.isArray(b.messages)){const sys=b.messages.filter(m=>m.role==='system');const rest=b.messages.filter(m=>m.role!=='system');b.messages=sys.concat(acc.exchange,rest);}a.posture={status:acc.status,placed:true,lines:acc.lines||{}};}return {json:j};});"
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [pos[0] + 180, pos[1] - 180],
      id: crypto.randomUUID(),
      name: 'R2 Lazy Accept Alt Merge'
    };

    wf.nodes.push(checkNode, ifNode, callNode, mergeNode);
    wf.connections['R2 Alternate Calls?'].main[0] = [{ node: 'R2 Lazy Accept Alt Check', type: 'main', index: 0 }];
    wf.connections['R2 Lazy Accept Alt Check'] = { main: [[{ node: 'R2 Lazy Accept Alt Needed?', type: 'main', index: 0 }]] };
    wf.connections['R2 Lazy Accept Alt Needed?'] = {
      main: [
        [{ node: 'R2 Lazy Accept Alt Call', type: 'main', index: 0 }],
        [{ node: 'R2 Lazy Accept Alt Merge', type: 'main', index: 0 }]
      ]
    };
    wf.connections['R2 Lazy Accept Alt Call'] = { main: [[{ node: 'R2 Lazy Accept Alt Merge', type: 'main', index: 0 }]] };
    wf.connections['R2 Lazy Accept Alt Merge'] = { main: [[{ node: 'R2 Alternate Call openrouter', type: 'main', index: 0 }]] };

    // Register R2 Lazy Accept Alt Call in Alternate Pass Out (matches Main LIB[3860]/LIB[3870]!)
    let apoJs = apo.parameters.jsCode;
    const nmAnchor = '"R2 Alt Judge Enforcer Resend Call openrouter"];';
    const aAnchor = '"R2 Alt Judge Enforcer Resend Call openrouter":()=>$("R2 Alt Judge Enforcer Resend Call openrouter")};';
    if (!apoJs.includes(nmAnchor) || !apoJs.includes(aAnchor)) {
      throw new Error('Alternate Pass Out missing expected NM/A anchor');
    }
    apoJs = apoJs.replace(
      nmAnchor,
      '"R2 Alt Judge Enforcer Resend Call openrouter","R2 Lazy Accept Alt Call"];'
    );
    apoJs = apoJs.replace(
      aAnchor,
      '"R2 Alt Judge Enforcer Resend Call openrouter":()=>$("R2 Alt Judge Enforcer Resend Call openrouter"),"R2 Lazy Accept Alt Call":()=>$("R2 Lazy Accept Alt Call")};'
    );
    apo.parameters.jsCode = apoJs;
  }

  // F. Include 'Panel Reserve direct' in Alternate Pass Check HOLD and R2 stubs (Defect #1)
  {
    const apc = wf.nodes.find(n => n.name === 'Alternate Pass Check');
    if (!apc) throw new Error('Child 1 missing Alternate Pass Check');
    saveRevertNode(apc);
    const holdAnchor = '"Panel Reserve openrouter",';
    if (!apc.parameters.jsCode.includes(holdAnchor)) throw new Error('Alternate Pass Check missing Panel Reserve openrouter HOLD entry');
    apc.parameters.jsCode = apc.parameters.jsCode.replace(holdAnchor, '"Panel Reserve direct","Panel Reserve openrouter",');

    for (const nm of ['R2 Alternate Payloads', 'R2 Alt Send Back Build']) {
      const sn = wf.nodes.find(n => n.name === nm);
      if (!sn) throw new Error('Child 1 missing stub ' + nm);
      saveRevertNode(sn);
      if (!sn.parameters.jsCode.includes('$("Panel Reserve openrouter");')) throw new Error(nm + ' missing Panel Reserve openrouter stub ref');
      sn.parameters.jsCode = sn.parameters.jsCode.replace('$("Panel Reserve openrouter");', '$("Panel Reserve openrouter");$("Panel Reserve direct");');
    }

    // Add A379 Gate 31 -> Panel Reserve direct -> A379 Tick 31 between slot 30 and 32
    const g30 = wf.nodes.find(n => n.name === 'A379 Gate 30');
    const t30 = wf.nodes.find(n => n.name === 'A379 Tick 30');
    if (!g30 || !t30) throw new Error('Child 1 missing A379 Gate 30 / Tick 30');
    const gate31 = {
      id: 'a379-g30-dir',
      name: 'A379 Gate 31',
      type: 'n8n-nodes-base.if',
      typeVersion: 2,
      executeOnce: true,
      position: [-3000, 3800],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
          conditions: [{
            id: 'a379g30d',
            leftValue: '={{ $(\'Alternate Pass Check\').first().json.ran["Panel Reserve direct"] === true }}',
            rightValue: true,
            operator: { type: 'boolean', operation: 'true', singleValue: true }
          }],
          combinator: 'and'
        },
        options: {}
      }
    };
    const resDirNode = {
      id: 'a379-h30-dir',
      name: 'Panel Reserve direct',
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [-2800, 3800],
      parameters: {
        jsCode: '\nreturn $(\'Alternate Pass In\').first().json.pass.h["Panel Reserve direct"].items.map(json=>({json}));'
      }
    };
    const tick31 = {
      id: 'a379-t30-dir',
      name: 'A379 Tick 31',
      type: 'n8n-nodes-base.set',
      typeVersion: 3.4,
      executeOnce: true,
      position: [-2600, 3800],
      parameters: {
        mode: 'manual',
        assignments: { assignments: [] },
        includeOtherFields: false,
        options: {}
      }
    };
    wf.nodes.push(gate31, resDirNode, tick31);
    wf.connections['A379 Gate 30'].main[1] = [{ node: 'A379 Gate 31', type: 'main', index: 0 }];
    wf.connections['A379 Tick 30'].main[0] = [{ node: 'A379 Gate 31', type: 'main', index: 0 }];
    wf.connections['A379 Gate 31'] = {
      main: [
        [{ node: 'Panel Reserve direct', type: 'main', index: 0 }],
        [{ node: 'A379 Gate 32', type: 'main', index: 0 }]
      ]
    };
    wf.connections['Panel Reserve direct'] = { main: [[{ node: 'A379 Tick 31', type: 'main', index: 0 }]] };
    wf.connections['A379 Tick 31'] = { main: [[{ node: 'A379 Gate 32', type: 'main', index: 0 }]] };
  }

  assertNoAdjacentBracesInExpr(wf, 'wf_child_rev13_candidate');
  const outPath = path.join(CAND, 'wf_child_rev13_candidate.json');
  writeCleanJson(outPath, wf, true);

  const rev = {
    package: 'REV13-COST-DIRECT',
    workflow: orig.id,
    name: orig.name,
    base_file: 'live_snapshots/wf_child_rev7_readback.json',
    base_file_sha256: sha256File(basePath),
    cand_file: 'candidate/wf_child_rev13_candidate.json',
    cand_file_sha256: sha256File(outPath),
    added_nodes: [
      'A379 Gate 31', 'Panel Reserve direct', 'A379 Tick 31',
      'R2 Lazy Accept Alt Check', 'R2 Lazy Accept Alt Needed?', 'R2 Lazy Accept Alt Call', 'R2 Lazy Accept Alt Merge'
    ],
    changed_nodes: changedNodes,
    base_snapshot: orig
  };
  writeCleanJson(path.join(CAND, 'revert_child_rev13.json'), rev, true);
}

function main() {
  fs.mkdirSync(CAND, { recursive: true });
  const directWf = buildDirectLlmWorkflow();
  writeCleanJson(path.join(CAND, 'wf_direct_llm_call_rev13.json'), directWf);
  buildPpjCandidate();
  buildCureCandidate();
  buildEarlyAltCandidate();
  buildChild1Candidate();
  console.log('Generated all Rev 13 child workflows + revert bundles in candidate/');
}

main();
