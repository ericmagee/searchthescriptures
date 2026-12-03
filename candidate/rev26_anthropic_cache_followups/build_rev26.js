'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

function sha256(s) {
  return crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
}
function sha256_16(s) {
  return sha256(s).slice(0, 16);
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
function replaceExact(src, target, replacement, label) {
  const idx = src.indexOf(target);
  assert(idx >= 0, 'Target not found for ' + label);
  assert.strictEqual(src.indexOf(target, idx + 1), -1, 'Target not unique for ' + label);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

const BASES = {
  ppj: {
    rel: 'live_snapshots/wf_ppj_rev25_readback.json',
    id: 'Y1VIsNB6KBrs1znP',
    expectedVid: '2026451b-2e2d-4760-9472-b493a0be974b',
    expectedMd5: 'ed054d00ce857613e54c034afaf2dcf4',
    prepNode: 'Prepare PPJ Request',
    tailMarker: /\nconst PPJ_ORDER\b/,
  },
  direct: {
    rel: 'live_snapshots/wf_direct_rev25_readback.json',
    id: '4mskYC013vUJARaE',
    expectedVid: '99fac452-60b4-4aaa-9331-990de0d860b3',
    expectedMd5: '2178cd9f1c441d2f09e747f877553b9d',
    prepNode: 'Prepare Direct Request',
    tailMarker: /\nconst ORDER\b/,
  },
  early_alt: {
    rel: 'live_snapshots/wf_early_alt_rev25_readback.json',
    id: 'SX4ZWtgHNs96uBOo',
    expectedVid: 'dd45118b-4bea-4a23-983a-15de5aa8fbe7',
    expectedMd5: '8f5583d11a7339d91cfcb8a7c480f2be',
    prepNode: 'Prepare Early Alt Request',
    tailMarker: /\nconst EA_ORDER\b/,
  },
  cure: {
    rel: 'live_snapshots/wf_cure_rev25_readback.json',
    id: 'c7366RPLb8vdMQg6',
    expectedVid: '8bcdc32b-553d-493f-b3b2-095ec7d77ecc',
    expectedMd5: 'f7cb8849bc9b6fa7f4d22344bd45256d',
    prepNode: 'Prepare Cure Request',
    tailMarker: /\nconst CURE_MAP\b/,
  },
};

const TARGET_STAGE = [
  "  const stage = String(input.stage || '');",
  "  const isOneShot = /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+)$/.test(stage.trim().toLowerCase());",
].join('\n');

const REPLACEMENT_STAGE = [
  "  const stage = String(input.stage || '');",
  "  const stNorm = stage.trim().toLowerCase();",
  "  const isOneShot = /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+|judge_contradiction|close_retry)$/.test(stNorm);",
  "  const isTerminalTail = !isOneShot && /^(?:(?:alt_|r2_alt_)?late_gate|fum|sj_reask|qr_follow_ask|qr_retry_ask|qr_answer_[dc]|qr_follow_[dc]|(?:alt_|r2_alt_)?reread|(?:alt_|r2_alt_)?je(?:_retry|_resend)?|enf_(?:retry|resend))$/.test(stNorm);",
].join('\n');

const TARGET_ANT = [
  "  if (fam === 'anthropic') {",
  "    const cc = { type: 'ephemeral', ttl: '1h' };",
  "    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);",
  "    const sysTexts = [];",
  "    const nonSys = [];",
  "    for (const m of msgsIn) {",
  "      if (!m) continue;",
  "      if (m.role === 'system') {",
  "        const st = flattenContent(m.content);",
  "        if (st) sysTexts.push(st);",
  "      } else nonSys.push(m);",
  "    }",
  "    let sysOut = o.system;",
  "    if (sysOut === undefined) {",
  "      if (sysTexts.length) {",
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = isOneShot ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  "      }",
  "    } else if (typeof sysOut === 'string') {",
  "      if (sysOut.length > 0) {",
  "        sysOut = isOneShot",
  "          ? [{ type: 'text', text: sysOut }]",
  "          : [{ type: 'text', text: sysOut, cache_control: Object.assign({}, cc) }];",
  "        if (sysTexts.length) sysOut.push({ type: 'text', text: sysTexts.join('\\n\\n') });",
  "      } else if (sysTexts.length) {",
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = isOneShot ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  "      }",
  "    } else if (Array.isArray(sysOut)) {",
  "      sysOut = sysOut",
  "        .filter(b => b != null)",
  "        .map(b => typeof b === 'string' ? { type: 'text', text: b } : Object.assign({ type: 'text' }, b));",
  "      if (!isOneShot && sysOut.length && !sysOut.some(b => b && b.cache_control)) {",
  "        const lastS = sysOut[sysOut.length - 1];",
  "        if (lastS && (lastS.text === undefined || String(lastS.text).length > 0)) {",
  "          lastS.cache_control = Object.assign({}, cc);",
  "        }",
  "      }",
  "      if (sysTexts.length) {",
  "        sysOut.push({ type: 'text', text: sysTexts.join('\\n\\n') });",
  "      }",
  "    }",
  "    const cleanedMsgs = [];",
  "    for (const m of nonSys) {",
  "      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';",
  "      let content = m.content;",
  "      if (Array.isArray(content)) {",
  "        content = content.map(b => {",
  "          if (typeof b === 'string') return { type: 'text', text: b };",
  "          const nb = Object.assign({}, b);",
  "          if (nb.type == null) nb.type = 'text';",
  "          if (isOneShot && nb.cache_control) delete nb.cache_control;",
  "          return nb;",
  "        });",
  "      } else {",
  "        content = String(content == null ? '' : content);",
  "      }",
  "      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {",
  "        const prev = cleanedMsgs[cleanedMsgs.length - 1];",
  "        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];",
  "        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];",
  "        prev.content = prevArr.concat(curArr);",
  "      } else {",
  "        cleanedMsgs.push({ role, content });",
  "      }",
  "    }",
  "    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });",
  "    if (isOneShot && Array.isArray(sysOut)) {",
  "      sysOut.forEach(b => { if (b && typeof b === 'object' && b.cache_control) delete b.cache_control; });",
  "    }",
  "    const topCc = isOneShot ? null : Object.assign({}, cc);",
  "    sanitizeAnthropicBreakpoints(sysOut !== undefined ? sysOut : null, cleanedMsgs, topCc, o.tools);",
  "    const req = {",
  "      model: directModel,",
  "      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)",
  "    };",
  "    if (topCc) req.cache_control = topCc;",
  "    if (sysOut !== undefined) req.system = sysOut;",
  "    req.messages = cleanedMsgs;",
  "    if (o.tools !== undefined) req.tools = o.tools;",
  "    if (typeof o.temperature === 'number') req.temperature = o.temperature;",
  "    return { fam, model: directModel, req_body: req };",
  "  }",
].join('\n');

const REPLACEMENT_ANT = [
  "  if (fam === 'anthropic') {",
  "    const cc = { type: 'ephemeral', ttl: '1h' };",
  "    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);",
  "    const hasBaseSys = o.system !== undefined && !(typeof o.system === 'string' && o.system.length === 0) && !(Array.isArray(o.system) && o.system.length === 0);",
  "    const sysTexts = [];",
  "    const deferredExtraSys = [];",
  "    const cleanedMsgs = [];",
  "    for (const m of msgsIn) {",
  "      if (!m) continue;",
  "      if (m.role === 'system') {",
  "        const st = flattenContent(m.content);",
  "        if (!st) continue;",
  "        if (hasBaseSys) {",
  "          const prev = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;",
  "          if (prev && prev.role === 'user') {",
  "            if (Array.isArray(prev.content)) prev.content.push({ type: 'text', text: st });",
  "            else prev.content = [{ type: 'text', text: String(prev.content == null ? '' : prev.content) }, { type: 'text', text: st }];",
  "          } else {",
  "            deferredExtraSys.push(st);",
  "          }",
  "        } else {",
  "          sysTexts.push(st);",
  "        }",
  "        continue;",
  "      }",
  "      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';",
  "      let content = m.content;",
  "      if (Array.isArray(content)) {",
  "        content = content.map(b => {",
  "          if (typeof b === 'string') return { type: 'text', text: b };",
  "          const nb = Object.assign({}, b);",
  "          if (nb.type == null) nb.type = 'text';",
  "          if (isOneShot && nb.cache_control) delete nb.cache_control;",
  "          return nb;",
  "        });",
  "      } else {",
  "        content = String(content == null ? '' : content);",
  "      }",
  "      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {",
  "        const prev = cleanedMsgs[cleanedMsgs.length - 1];",
  "        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];",
  "        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];",
  "        prev.content = prevArr.concat(curArr);",
  "      } else {",
  "        cleanedMsgs.push({ role, content });",
  "      }",
  "    }",
  "    if (deferredExtraSys.length) {",
  "      const extraStr = deferredExtraSys.join('\\n\\n');",
  "      const lastM = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;",
  "      if (lastM && lastM.role === 'user') {",
  "        if (Array.isArray(lastM.content)) lastM.content.push({ type: 'text', text: extraStr });",
  "        else lastM.content = [{ type: 'text', text: String(lastM.content == null ? '' : lastM.content) }, { type: 'text', text: extraStr }];",
  "      } else {",
  "        cleanedMsgs.push({ role: 'user', content: extraStr });",
  "      }",
  "    }",
  "    let sysOut = o.system;",
  "    if (sysOut === undefined) {",
  "      if (sysTexts.length) {",
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = (isOneShot || isTerminalTail) ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  "      }",
  "    } else if (typeof sysOut === 'string') {",
  "      if (sysOut.length > 0) {",
  "        sysOut = (isOneShot || isTerminalTail)",
  "          ? [{ type: 'text', text: sysOut }]",
  "          : [{ type: 'text', text: sysOut, cache_control: Object.assign({}, cc) }];",
  "      } else if (sysTexts.length) {",
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = (isOneShot || isTerminalTail) ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  "      }",
  "    } else if (Array.isArray(sysOut)) {",
  "      sysOut = sysOut",
  "        .filter(b => b != null)",
  "        .map(b => typeof b === 'string' ? { type: 'text', text: b } : Object.assign({ type: 'text' }, b));",
  "      if (!isOneShot && !isTerminalTail && sysOut.length && !sysOut.some(b => b && b.cache_control)) {",
  "        const lastS = sysOut[sysOut.length - 1];",
  "        if (lastS && (lastS.text === undefined || String(lastS.text).length > 0)) {",
  "          lastS.cache_control = Object.assign({}, cc);",
  "        }",
  "      } else if (!hasBaseSys && sysTexts.length) {",
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = (isOneShot || isTerminalTail) ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  "      }",
  "    }",
  "    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });",
  "    if (isOneShot && Array.isArray(sysOut)) {",
  "      sysOut.forEach(b => { if (b && typeof b === 'object' && b.cache_control) delete b.cache_control; });",
  "    }",
  "    let toolsOut = o.tools;",
  "    if (isOneShot && Array.isArray(toolsOut)) {",
  "      toolsOut = toolsOut.map(t => {",
  "        if (t && typeof t === 'object' && t.cache_control) { const nt = Object.assign({}, t); delete nt.cache_control; return nt; }",
  "        return t;",
  "      });",
  "    }",
  "    if (isTerminalTail) {",
  "      const hasAntMark =",
  "        (Array.isArray(sysOut) && sysOut.some(b => b && typeof b === 'object' && b.cache_control)) ||",
  "        cleanedMsgs.some(m => m && Array.isArray(m.content) && m.content.some(b => b && typeof b === 'object' && b.cache_control)) ||",
  "        (Array.isArray(toolsOut) && toolsOut.some(t => t && typeof t === 'object' && t.cache_control));",
  "      if (!hasAntMark && Array.isArray(sysOut) && sysOut.length) {",
  "        for (let si = sysOut.length - 1; si >= 0; si--) {",
  "          const lastS = sysOut[si];",
  "          if (lastS && typeof lastS === 'object' && (lastS.text === undefined || String(lastS.text).length > 0)) {",
  "            lastS.cache_control = Object.assign({}, cc);",
  "            break;",
  "          }",
  "        }",
  "      }",
  "    }",
  "    const topCc = (isOneShot || isTerminalTail) ? null : Object.assign({}, cc);",
  "    sanitizeAnthropicBreakpoints(sysOut !== undefined ? sysOut : null, cleanedMsgs, topCc, toolsOut);",
  "    const req = {",
  "      model: directModel,",
  "      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)",
  "    };",
  "    if (topCc) req.cache_control = topCc;",
  "    if (sysOut !== undefined) req.system = sysOut;",
  "    req.messages = cleanedMsgs;",
  "    if (toolsOut !== undefined) req.tools = toolsOut;",
  "    if (typeof o.temperature === 'number') req.temperature = o.temperature;",
  "    return { fam, model: directModel, req_body: req };",
  "  }",
].join('\n');

const TARGET_OR = [
  "  if (/^anthropic\\//i.test(directModel) && Array.isArray(req.messages)) {",
  "    if (isOneShot) {",
  "      delete req.cache_control;",
  "      req.messages = req.messages.map(m => {",
  "        if (m && Array.isArray(m.content)) {",
  "          return Object.assign({}, m, { content: m.content.map(b => { if (b && typeof b === 'object' && b.cache_control) { const nb = Object.assign({}, b); delete nb.cache_control; return nb; } return b; }) });",
  "        }",
  "        return m;",
  "      });",
  "    } else {",
  "      const orCc = { type: 'ephemeral', ttl: '1h' };",
  "      req.messages = req.messages.map(m => {",
  "        if (m && Array.isArray(m.content)) {",
  "          return Object.assign({}, m, {",
  "            content: m.content.map(b => {",
  "              if (b && typeof b === 'object') {",
  "                const nb = Object.assign({}, b);",
  "                if (nb.cache_control) nb.cache_control = Object.assign({}, orCc);",
  "                return nb;",
  "              }",
  "              return b;",
  "            }),",
  "          });",
  "        }",
  "        return m;",
  "      });",
  "      let existingMarks = 0;",
  "      req.messages.forEach(m => {",
  "        if (m && Array.isArray(m.content)) {",
  "          m.content.forEach(b => { if (b && typeof b === 'object' && b.cache_control) existingMarks++; });",
  "        }",
  "      });",
  "      if (Array.isArray(req.tools)) {",
  "        req.tools = req.tools.map(t => {",
  "          if (t && typeof t === 'object' && t.cache_control) {",
  "            existingMarks++;",
  "            return Object.assign({}, t, { cache_control: Object.assign({}, orCc) });",
  "          }",
  "          return t;",
  "        });",
  "      }",
  "      let longestIdx = -1, longestLen = 0;",
  "      req.messages.forEach((m, i) => {",
  "        if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {",
  "          longestLen = m.content.length;",
  "          longestIdx = i;",
  "        }",
  "      });",
  "      let marks = existingMarks;",
  "      req.messages = req.messages.map((m, i) => {",
  "        if (!m) return m;",
  "        if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 3) {",
  "          marks++;",
  "          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };",
  "        }",
  "        if (i === longestIdx && typeof m.content === 'string' && marks < 3) {",
  "          marks++;",
  "          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };",
  "        }",
  "        return m;",
  "      });",
  "      sanitizeAnthropicBreakpoints(null, req.messages, orCc, req.tools);",
  "      req.cache_control = Object.assign({}, orCc);",
  "    }",
  "  }",
].join('\n');

const REPLACEMENT_OR = [
  "  if (/^anthropic\\//i.test(directModel) && Array.isArray(req.messages)) {",
  "    const cloneArrBlocks = arr => arr.filter(b => b != null).map(b => {",
  "      if (typeof b === 'string') return { type: 'text', text: b };",
  "      if (typeof b === 'object') {",
  "        const nb = Object.assign({}, b);",
  "        if (nb.type == null) nb.type = 'text';",
  "        if (nb.cache_control) nb.cache_control = Object.assign({}, nb.cache_control);",
  "        return nb;",
  "      }",
  "      return b;",
  "    });",
  "    if (Array.isArray(req.system)) req.system = cloneArrBlocks(req.system);",
  "    req.messages = req.messages.map(m => {",
  "      if (m && Array.isArray(m.content)) return Object.assign({}, m, { content: cloneArrBlocks(m.content) });",
  "      return m;",
  "    });",
  "    if (Array.isArray(req.tools)) {",
  "      req.tools = req.tools.map(t => (t && typeof t === 'object') ? Object.assign({}, t, t.cache_control ? { cache_control: Object.assign({}, t.cache_control) } : {}) : t);",
  "    }",
  "    if (isOneShot) {",
  "      delete req.cache_control;",
  "      if (Array.isArray(req.system)) req.system.forEach(b => { if (b && typeof b === 'object') delete b.cache_control; });",
  "      req.messages.forEach(m => { if (m && Array.isArray(m.content)) m.content.forEach(b => { if (b && typeof b === 'object') delete b.cache_control; }); });",
  "      if (Array.isArray(req.tools)) req.tools.forEach(t => { if (t && typeof t === 'object') delete t.cache_control; });",
  "    } else if (isTerminalTail) {",
  "      delete req.cache_control;",
  "      const hasOrMark =",
  "        (Array.isArray(req.system) && req.system.some(b => b && typeof b === 'object' && b.cache_control)) ||",
  "        req.messages.some(m => m && Array.isArray(m.content) && m.content.some(b => b && typeof b === 'object' && b.cache_control)) ||",
  "        (Array.isArray(req.tools) && req.tools.some(t => t && typeof t === 'object' && t.cache_control));",
  "      if (!hasOrMark) {",
  "        const orCc = { type: 'ephemeral', ttl: '1h' };",
  "        let marked = false;",
  "        if (typeof req.system === 'string' && req.system.length > 0) {",
  "          req.system = [{ type: 'text', text: req.system, cache_control: Object.assign({}, orCc) }];",
  "          marked = true;",
  "        } else if (Array.isArray(req.system) && req.system.length) {",
  "          for (let si = req.system.length - 1; si >= 0; si--) {",
  "            const b = req.system[si];",
  "            if (b && typeof b === 'object' && (b.text === undefined || String(b.text).length > 0)) {",
  "              b.cache_control = Object.assign({}, orCc);",
  "              marked = true;",
  "              break;",
  "            }",
  "          }",
  "        }",
  "        if (!marked) {",
  "          for (let mi = req.messages.length - 1; mi >= 0; mi--) {",
  "            const m = req.messages[mi];",
  "            if (!m || m.role !== 'system') continue;",
  "            if (typeof m.content === 'string' && m.content.length > 0) {",
  "              req.messages[mi] = Object.assign({}, m, {",
  "                content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }],",
  "              });",
  "              marked = true;",
  "              break;",
  "            } else if (Array.isArray(m.content) && m.content.length) {",
  "              for (let bi = m.content.length - 1; bi >= 0; bi--) {",
  "                const b = m.content[bi];",
  "                if (b && typeof b === 'object' && (b.text === undefined || String(b.text).length > 0)) {",
  "                  b.cache_control = Object.assign({}, orCc);",
  "                  marked = true;",
  "                  break;",
  "                }",
  "              }",
  "              if (marked) break;",
  "            }",
  "          }",
  "        }",
  "      }",
  "      sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? req.system : null, req.messages, null, req.tools);",
  "    } else {",
  "      const orCc = { type: 'ephemeral', ttl: '1h' };",
  "      let existingMarks = 0;",
  "      if (Array.isArray(req.system)) {",
  "        req.system.forEach(b => { if (b && typeof b === 'object' && b.cache_control) { b.cache_control = Object.assign({}, orCc); existingMarks++; } });",
  "      }",
  "      req.messages.forEach(m => {",
  "        if (m && Array.isArray(m.content)) {",
  "          m.content.forEach(b => { if (b && typeof b === 'object' && b.cache_control) { b.cache_control = Object.assign({}, orCc); existingMarks++; } });",
  "        }",
  "      });",
  "      if (Array.isArray(req.tools)) {",
  "        req.tools.forEach(t => { if (t && typeof t === 'object' && t.cache_control) { t.cache_control = Object.assign({}, orCc); existingMarks++; } });",
  "      }",
  "      if (typeof req.system === 'string' && req.system.length > 0 && existingMarks < 3) {",
  "        existingMarks++;",
  "        req.system = [{ type: 'text', text: req.system, cache_control: Object.assign({}, orCc) }];",
  "      }",
  "      let longestIdx = -1, longestLen = 0;",
  "      req.messages.forEach((m, i) => {",
  "        if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {",
  "          longestLen = m.content.length;",
  "          longestIdx = i;",
  "        }",
  "      });",
  "      let marks = existingMarks;",
  "      req.messages = req.messages.map((m, i) => {",
  "        if (!m) return m;",
  "        if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 3) {",
  "          marks++;",
  "          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };",
  "        }",
  "        if (i === longestIdx && typeof m.content === 'string' && marks < 3) {",
  "          marks++;",
  "          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };",
  "        }",
  "        return m;",
  "      });",
  "      sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? req.system : null, req.messages, orCc, req.tools);",
  "      req.cache_control = Object.assign({}, orCc);",
  "    }",
  "  }",
].join('\n');

const TARGET_CURE_STAGE = "    cache_key: runToken + ':judge:' + seat,\n    conv_id: convId,\n    stage: 'cure'";
const REPLACEMENT_CURE_STAGE = "    cache_key: runToken + ':judge:' + seat,\n    conv_id: convId,\n    stage: itemObj.fum ? 'fum' : 'cure'";

const baseWfs = {};
const candWfs = {};
const baseCanons = {};
const candCanons = {};
const manifestWorkflows = {};
const generatedFiles = {};
const diffSections = [];

for (const [k, cfg] of Object.entries(BASES)) {
  const fullPath = path.join(ROOT, cfg.rel);
  assert(fs.existsSync(fullPath), 'Missing live snapshot: ' + cfg.rel);
  const wf = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  assert.strictEqual(wf.id, cfg.id, k + ' workflow id mismatch');
  assert.strictEqual(wf.versionId, cfg.expectedVid, k + ' versionId mismatch');
  const cm = canonMd5(wf);
  assert.strictEqual(cm.md5, cfg.expectedMd5, k + ' canon_md5 mismatch');
  baseWfs[k] = wf;
  baseCanons[k] = cm;
  candWfs[k] = JSON.parse(JSON.stringify(wf));
}

diffSections.push(
  '# Revision 26 v2 (`REV26-ANTHROPIC-CACHE-FOLLOWUPS`, `WALL-13819` Follow-ups 1, 2, 3, `#809`, & `WALL-13829` FIX 1 + FIX 2 `#813`) Verbatim Diffs',
  '',
  '- Main Workflow (`moMxiV4Irg1uRBZN`, `3956ec63`): UNCHANGED (`main_changed=false`).',
  '- Child Workflow (`MqQHRl7mQQ0z8QdT`, `d070fc9a`): UNCHANGED (`child_changed=false`).',
  '- Shared Library (`lib_sha16=f574dcd26526e58a`): UNCHANGED (`shared_library_changed=false`).',
  ''
);

const sharedOps = [
  { id: 'R26-SIB-STAGE', target: TARGET_STAGE, replacement: REPLACEMENT_STAGE },
  { id: 'R26-SIB-ANT', target: TARGET_ANT, replacement: REPLACEMENT_ANT },
  { id: 'R26-SIB-OR', target: TARGET_OR, replacement: REPLACEMENT_OR },
];

for (const op of sharedOps) {
  diffSections.push(
    '### Shared `' + op.id + '` (All 4 Siblings)',
    'Before:',
    '```js',
    op.target,
    '```',
    'After:',
    '```js',
    op.replacement,
    '```',
    ''
  );
}

for (const [k, cfg] of Object.entries(BASES)) {
  const bn = baseWfs[k].nodes.find(n => n.name === cfg.prepNode);
  const cn = candWfs[k].nodes.find(n => n.name === cfg.prepNode);
  assert(bn && cn, 'Missing prep node in ' + k);
  let src = cn.parameters.jsCode;
  const opsApplied = [];
  for (const op of sharedOps) {
    src = replaceExact(src, op.target, op.replacement, k + ':' + op.id);
    opsApplied.push({
      id: op.id,
      node: cfg.prepNode,
      node_id: cn.id,
      target: op.target,
      replacement: op.replacement,
    });
  }
  if (k === 'cure') {
    src = replaceExact(src, TARGET_CURE_STAGE, REPLACEMENT_CURE_STAGE, 'cure:R26-CURE-STAGE');
    opsApplied.push({
      id: 'R26-CURE-STAGE',
      node: cfg.prepNode,
      node_id: cn.id,
      target: TARGET_CURE_STAGE,
      replacement: REPLACEMENT_CURE_STAGE,
    });
    diffSections.push(
      '### `cure` Only -- `R26-CURE-STAGE` (`Prepare Cure Request`)',
      'Before:',
      '```js',
      TARGET_CURE_STAGE,
      '```',
      'After:',
      '```js',
      REPLACEMENT_CURE_STAGE,
      '```',
      ''
    );
  }
  cn.parameters.jsCode = src;
  const cc = canonMd5(candWfs[k]);
  candCanons[k] = cc;

  // Verify exact revert round-trip
  const revertDoc = {
    package: 'REVISION 26 (REV26-ANTHROPIC-CACHE-FOLLOWUPS)',
    workflow: k,
    reverts_to: {
      path: cfg.rel,
      id: cfg.id,
      versionId: baseWfs[k].versionId,
      canon_md5: baseCanons[k].md5,
      canon_bytes: baseCanons[k].bytes,
    },
    nodes: [{
      name: cfg.prepNode,
      id: bn.id,
      before_sha256: sha256(bn.parameters.jsCode),
      after_sha256: sha256(cn.parameters.jsCode),
      jsCode: bn.parameters.jsCode,
    }],
  };
  const revWf = JSON.parse(JSON.stringify(candWfs[k]));
  revWf.nodes.find(n => n.name === cfg.prepNode).parameters.jsCode = revertDoc.nodes[0].jsCode;
  const rc = canonMd5(revWf);
  assert.strictEqual(rc.md5, baseCanons[k].md5, k + ' revert md5 mismatch');
  assert.strictEqual(rc.bytes, baseCanons[k].bytes, k + ' revert bytes mismatch');

  const candFile = `wf_${k}_rev26_candidate.json`;
  const patchFile = `patch_rev26_${k}.json`;
  const revertFile = `revert_${k}_rev26.json`;

  const candStr = JSON.stringify(candWfs[k], null, 2);
  const patchStr = JSON.stringify({
    package: 'REVISION 26 (REV26-ANTHROPIC-CACHE-FOLLOWUPS)',
    workflow: k,
    base: revertDoc.reverts_to,
    target: { canon_md5: cc.md5, canon_bytes: cc.bytes },
    ops: opsApplied,
  }, null, 2);
  const revertStr = JSON.stringify(revertDoc, null, 2);

  fs.writeFileSync(path.join(OUT_DIR, candFile), candStr, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, patchFile), patchStr, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, revertFile), revertStr, 'utf8');

  generatedFiles[candFile] = { bytes: Buffer.byteLength(candStr, 'utf8'), sha256_16: sha256_16(candStr) };
  generatedFiles[patchFile] = { bytes: Buffer.byteLength(patchStr, 'utf8'), sha256_16: sha256_16(patchStr) };
  generatedFiles[revertFile] = { bytes: Buffer.byteLength(revertStr, 'utf8'), sha256_16: sha256_16(revertStr) };

  manifestWorkflows[k] = {
    id: cfg.id,
    base_path: cfg.rel,
    base_versionId: baseWfs[k].versionId,
    base_canon_md5: baseCanons[k].md5,
    base_canon_bytes: baseCanons[k].bytes,
    cand_canon_md5: cc.md5,
    cand_canon_bytes: cc.bytes,
    ops_count: opsApplied.length,
    nodes_modified: [cfg.prepNode],
    node_hashes: {
      [cfg.prepNode]: {
        id: cn.id,
        before_len: bn.parameters.jsCode.length,
        after_len: cn.parameters.jsCode.length,
        before_sha256: sha256(bn.parameters.jsCode),
        after_sha256: sha256(cn.parameters.jsCode),
      },
    },
    revert_exact_match: true,
  };
}

// Verify 100% byte-identical helper logic across all 4 sibling candidates
const helpers = Object.entries(BASES).map(([k, cfg]) => {
  const code = candWfs[k].nodes.find(n => n.name === cfg.prepNode).parameters.jsCode;
  const idx = code.search(cfg.tailMarker);
  assert(idx > 0, 'Missing tail marker in ' + cfg.prepNode);
  return { k, helper: code.slice(0, idx), sha256: sha256(code.slice(0, idx)) };
});
for (const h of helpers) {
  assert.strictEqual(h.helper, helpers[0].helper, 'Sibling helper diverged in ' + h.k);
}

const s1Text = diffSections.join('\n');
const allRepl = [REPLACEMENT_STAGE, REPLACEMENT_ANT, REPLACEMENT_OR, REPLACEMENT_CURE_STAGE, s1Text].join('\n');
const guardrails = checkGuardrails(allRepl);
for (const [gk, gv] of Object.entries(guardrails)) {
  assert.strictEqual(gv, 0, 'Guardrail violation: ' + gk + '=' + gv);
}

fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), s1Text, 'utf8');
generatedFiles['s1_verbatim_diffs.md'] = {
  bytes: Buffer.byteLength(s1Text, 'utf8'),
  sha256_16: sha256_16(s1Text),
};

const manifest = {
  package: 'REVISION 26 (REV26-ANTHROPIC-CACHE-FOLLOWUPS)',
  strictly_offline: true,
  scope: 'Follow-up 1 (isTerminalTail vs isOneShot + Prepare Cure Request fum stage), Follow-up 2 (OpenRouter ^anthropic/ req.system array/string normalization + sanitization), Follow-up 3 (QR Ask / QR Follow reminder moved into trailing/turn user block so req.system stays byte-identical across QR Ask -> QR Follow -> Panel Judges), WALL-13829 FIX 1 (enforcer_primer and close_primer promoted back to multi-turn 1h write), and WALL-13829 FIX 2 (unmarked isTerminalTail requests with zero upstream cache_control place one 1h marker on last system block/message while keeping req.cache_control deleted).',
  main_changed: false,
  child_changed: false,
  shared_library_changed: false,
  sibling_helper_parity: {
    identical: true,
    helper_len: helpers[0].helper.length,
    helper_sha256: helpers[0].sha256,
  },
  guardrails,
  workflows: manifestWorkflows,
  files: generatedFiles,
};

fs.writeFileSync(path.join(OUT_DIR, 'manifest_rev26_anthropic_followups.json'), JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  main_changed: false,
  child_changed: false,
  shared_library_changed: false,
  sibling_helper_len: helpers[0].helper.length,
  sibling_helper_sha256: helpers[0].sha256,
  guardrails,
  workflows: Object.fromEntries(Object.entries(manifestWorkflows).map(([k, v]) => [k, {
    base: v.base_canon_md5,
    cand: v.cand_canon_md5,
    ops: v.ops_count,
  }])),
}, null, 2));
