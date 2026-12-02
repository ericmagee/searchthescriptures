#!/usr/bin/env node
'use strict';
/**
 * Deterministic offline builder for Revision 25 (REV25-ANTHROPIC-CACHING-QR-FIX).
 * Reads live snapshots cleanly, applies exact minimal unique-anchor patches across:
 *   - 4 sibling workflows (Prepare PPJ/Direct/Early Alt/Cure Request, byte-identical helper logic)
 *   - Main workflow (D1..C4 Build, Early Alternate Build, QR Final, QR Follow Final)
 * Verifies Child (d070fc9a) & Shared Library (f574dcd26526e58a) need zero edits,
 * enforces guardrails + VM compilation + exact revert round-trips, and writes
 * candidate JSONs, revert JSONs, patches, s1_verbatim_diffs.md, and manifest.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const BASES = {
  main: {
    rel: 'live_snapshots/wf_main_rev24_readback.json',
    id: 'moMxiV4Irg1uRBZN',
    expectedVersionId: '8b76915a-1fbe-4c2b-9990-77215afec3eb',
    expectedCanonMd5: '74e2f10f13615ea602d9c4d7718f0ce6',
  },
  child: {
    rel: 'live_snapshots/wf_child_rev19_readback.json',
    id: 'MqQHRl7mQQ0z8QdT',
    expectedVersionId: 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7',
  },
  ppj: {
    rel: 'live_snapshots/wf_ppj_rev22a_readback.json',
    id: 'Y1VIsNB6KBrs1znP',
    expectedVersionIdPrefix: '5e13bd83',
    prepNode: 'Prepare PPJ Request',
  },
  direct: {
    rel: 'live_snapshots/wf_direct_rev22a_readback.json',
    id: '4mskYC013vUJARaE',
    expectedVersionIdPrefix: 'f9a2b6e0',
    prepNode: 'Prepare Direct Request',
  },
  early_alt: {
    rel: 'live_snapshots/wf_early_alt_rev22a_readback.json',
    id: 'SX4ZWtgHNs96uBOo',
    expectedVersionIdPrefix: '586f4034',
    prepNode: 'Prepare Early Alt Request',
  },
  cure: {
    rel: 'live_snapshots/wf_cure_rev22a_readback.json',
    id: 'c7366RPLb8vdMQg6',
    expectedVersionIdPrefix: '7d6c5633',
    prepNode: 'Prepare Cure Request',
  },
};

function sha256hex(v) {
  return crypto.createHash('sha256').update(Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8')).digest('hex');
}

function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}

function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map((n) => [
    n.name,
    n.type !== undefined ? n.type : null,
    n.parameters && n.parameters.jsCode !== undefined ? n.parameters.jsCode : '',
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

// ---------------------------------------------------------------------------
// 1. Load and assert base snapshots
// ---------------------------------------------------------------------------
const rawDocs = {};
const baseWfs = {};
const baseCanons = {};
for (const [key, cfg] of Object.entries(BASES)) {
  const full = path.join(ROOT, cfg.rel);
  rawDocs[key] = fs.readFileSync(full, 'utf8');
  baseWfs[key] = JSON.parse(rawDocs[key]);
  baseCanons[key] = canonMd5(baseWfs[key]);
  if (cfg.expectedVersionId) {
    assert.strictEqual(baseWfs[key].versionId, cfg.expectedVersionId, `${key} versionId mismatch`);
  }
  if (cfg.expectedVersionIdPrefix) {
    assert(String(baseWfs[key].versionId).startsWith(cfg.expectedVersionIdPrefix), `${key} versionId prefix mismatch: ${baseWfs[key].versionId}`);
  }
  if (cfg.expectedCanonMd5) {
    assert.strictEqual(baseCanons[key].md5, cfg.expectedCanonMd5, `${key} canon_md5 mismatch`);
  }
}

// Verify Shared Library & Child R2 Alternate Build already set 1h TTL
const baseLibCode = baseWfs.main.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
const libParts = libcore.splitLib(baseLibCode);
const baseLibSha16 = libcore.libSha16(libParts.lines);
assert.strictEqual(baseLibSha16, 'f574dcd26526e58a', 'Unexpected Shared Library sha16');
const r2AltNode = baseWfs.child.nodes.find((n) => n.name === 'R2 Alternate Build');
const r2AltKeys = libcore.stubKeys(r2AltNode.parameters.jsCode);
const r2AltSrc = libcore.rebuild(libParts.lines, libParts.map[r2AltKeys[0]]);
assert(
  r2AltSrc.includes("if(__afam==='anthropic'){body={model:a.api_model,max_tokens:a.max_tokens,system:[{type:'text',text:SYS,cache_control:{type:'ephemeral',ttl:'1h'}}],messages:(__AA?POSTURE.head(__AA,false):[]).concat([{role:'user',content:[{type:'text',text:user,cache_control:{type:'ephemeral',ttl:'1h'}}]}])};}"),
  'Child R2 Alternate Build expected to already set 1h TTL via LIB[3303]'
);

// ---------------------------------------------------------------------------
// 2. Define byte-identical Sibling Prepare * Request OPS (lines 91-289)
// ---------------------------------------------------------------------------
const SIBLING_TARGET_SANITIZE_BP = [
  'function sanitizeAnthropicBreakpoints(sys, msgs) {',
  '  const refs = [];',
  '  if (Array.isArray(sys)) {',
  '    sys.forEach((b, i) => {',
  "      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'sys', b, idx: i });",
  '    });',
  '  }',
  '  if (Array.isArray(msgs)) {',
  '    msgs.forEach((m, mi) => {',
  '      if (m && Array.isArray(m.content)) {',
  '        m.content.forEach((b, bi) => {',
  "          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'msg', b, mi, bi });",
  '        });',
  '      }',
  '    });',
  '  }',
  '  // Anthropic allows max 4 cache_control breakpoints: keep earliest system breakpoints and latest message breakpoint(s).',
  '  if (refs.length > 4) {',
  "    const sysRefs = refs.filter(r => r.kind === 'sys');",
  "    const msgRefs = refs.filter(r => r.kind === 'msg');",
  '    const keep = new Set();',
  '    for (const r of sysRefs.slice(0, 2)) keep.add(r);',
  '    const rem = 4 - keep.size;',
  '    for (const r of msgRefs.slice(-rem)) keep.add(r);',
  '    for (const r of refs) {',
  '      if (!keep.has(r)) delete r.b.cache_control;',
  '    }',
  '  }',
  '}',
].join('\n');

const SIBLING_REPLACEMENT_SANITIZE_BP = [
  'function ttlRank(cc) {',
  "  return cc && cc.ttl === '1h' ? 2 : 1;",
  '}',
  '',
  'function normCc(ttl) {',
  "  return ttl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };",
  '}',
  '',
  'function sanitizeAnthropicBreakpoints(sys, msgs, topCc, tools) {',
  '  const refs = [];',
  '  if (Array.isArray(tools)) {',
  '    tools.forEach((b, i) => {',
  "      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'tools', b, idx: i });",
  '    });',
  '  }',
  '  if (Array.isArray(sys)) {',
  '    sys.forEach((b, i) => {',
  "      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'sys', b, idx: i });",
  '    });',
  '  }',
  '  if (Array.isArray(msgs)) {',
  '    msgs.forEach((m, mi) => {',
  '      if (m && Array.isArray(m.content)) {',
  '        m.content.forEach((b, bi) => {',
  "          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'msg', b, mi, bi });",
  '        });',
  '      }',
  '    });',
  '  }',
  '  // Rule 3: When top-level automatic caching is set, prevent last-block TTL mismatch.',
  '  const topRank = topCc ? ttlRank(topCc) : 0;',
  '  if (topCc) {',
  '    let finalB = null;',
  '    if (Array.isArray(msgs) && msgs.length) {',
  '      const lastMsg = msgs[msgs.length - 1];',
  '      if (lastMsg && Array.isArray(lastMsg.content)) {',
  '        for (let bi = lastMsg.content.length - 1; bi >= 0; bi--) {',
  '          const blk = lastMsg.content[bi];',
  "          if (blk && typeof blk === 'object' && (blk.text === undefined || String(blk.text).length > 0)) {",
  '            finalB = blk;',
  '            break;',
  '          }',
  '        }',
  '      }',
  '    } else if (Array.isArray(sys) && sys.length) {',
  '      finalB = sys[sys.length - 1];',
  '    }',
  "    if (finalB && typeof finalB === 'object' && finalB.cache_control && ttlRank(finalB.cache_control) !== topRank) {",
  '      finalB.cache_control = normCc(topCc.ttl);',
  '    }',
  '  }',
  '  // Rule 2: Strict descending TTL (tools -> system -> messages -> top-level auto): a 1h block must never follow a 5m block.',
  '  let minLater = topRank;',
  '  for (let i = refs.length - 1; i >= 0; i--) {',
  '    const r = refs[i];',
  '    const cur = ttlRank(r.b.cache_control);',
  '    if (cur < minLater) {',
  "      r.b.cache_control = normCc('1h');",
  '    } else {',
  '      minLater = Math.max(minLater, cur);',
  '    }',
  '  }',
  '  // Rule 1: Anthropic allows max 4 total breakpoints; reserve 1 slot whenever top-level cache_control is active (max 3 explicit).',
  '  const maxExplicit = topCc ? 3 : 4;',
  '  if (refs.length > maxExplicit) {',
  "    const toolRefs = refs.filter(r => r.kind === 'tools');",
  "    const sysRefs = refs.filter(r => r.kind === 'sys');",
  "    const msgRefs = refs.filter(r => r.kind === 'msg');",
  '    const keep = new Set();',
  '    for (const r of toolRefs) { if (keep.size < maxExplicit) keep.add(r); }',
  '    for (const r of sysRefs.slice(0, 2)) { if (keep.size < maxExplicit) keep.add(r); }',
  '    const rem = maxExplicit - keep.size;',
  '    if (rem > 0) {',
  '      for (const r of msgRefs.slice(-rem)) keep.add(r);',
  '    }',
  '    for (const r of refs) {',
  '      if (!keep.has(r)) delete r.b.cache_control;',
  '    }',
  '  }',
  '}',
].join('\n');

const SIBLING_TARGET_STAGE_AND_BODY = [
  "  const stage = String(input.stage || '');",
].join('\n');

const SIBLING_REPLACEMENT_STAGE_AND_BODY = [
  "  const stage = String(input.stage || '');",
  "  const isOneShot = /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+)$/.test(stage.trim().toLowerCase());",
].join('\n');

const SIBLING_TARGET_ANTHROPIC = [
  "  if (fam === 'anthropic') {",
  "    const isDebater = /^(?:d|c)[1-4](?:b)?\\b/i.test(stage);",
  '    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);',
  '    const sysTexts = [];',
  '    const nonSys = [];',
  '    for (const m of msgsIn) {',
  '      if (!m) continue;',
  "      if (m.role === 'system') sysTexts.push(flattenContent(m.content));",
  '      else nonSys.push(m);',
  '    }',
  '    let sysOut = o.system;',
  '    if (sysOut === undefined && sysTexts.length) {',
  "      const cc = isDebater ? { type: 'ephemeral' } : { type: 'ephemeral', ttl: '1h' };",
  "      sysOut = [{ type: 'text', text: sysTexts.join('\\n\\n'), cache_control: cc }];",
  '    }',
  '    const cleanedMsgs = [];',
  '    for (const m of nonSys) {',
  "      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';",
  '      let content = m.content;',
  '      if (Array.isArray(content)) {',
  '        content = content.map(b => {',
  "          if (typeof b === 'string') return { type: 'text', text: b };",
  '          const nb = Object.assign({}, b);',
  "          if (nb.type == null) nb.type = 'text';",
  '          return nb;',
  '        });',
  '      } else {',
  "        content = String(content == null ? '' : content);",
  '      }',
  '      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {',
  '        const prev = cleanedMsgs[cleanedMsgs.length - 1];',
  "        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];",
  "        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];",
  '        prev.content = prevArr.concat(curArr);',
  '      } else {',
  '        cleanedMsgs.push({ role, content });',
  '      }',
  '    }',
  "    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });",
  '    if (sysOut !== undefined) sanitizeAnthropicBreakpoints(sysOut, cleanedMsgs);',
  '    else sanitizeAnthropicBreakpoints(null, cleanedMsgs);',
  '    const req = {',
  '      model: directModel,',
  '      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)',
  '    };',
  '    if (sysOut !== undefined) req.system = sysOut;',
  '    req.messages = cleanedMsgs;',
  "    if (typeof o.temperature === 'number') req.temperature = o.temperature;",
  '    return { fam, model: directModel, req_body: req };',
  '  }',
].join('\n');

const SIBLING_REPLACEMENT_ANTHROPIC = [
  "  if (fam === 'anthropic') {",
  "    const cc = { type: 'ephemeral', ttl: '1h' };",
  '    const msgsIn = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);',
  '    const sysTexts = [];',
  '    const nonSys = [];',
  '    for (const m of msgsIn) {',
  '      if (!m) continue;',
  "      if (m.role === 'system') {",
  '        const st = flattenContent(m.content);',
  '        if (st) sysTexts.push(st);',
  '      } else nonSys.push(m);',
  '    }',
  '    let sysOut = o.system;',
  '    if (sysOut === undefined) {',
  '      if (sysTexts.length) {',
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = isOneShot ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  '      }',
  "    } else if (typeof sysOut === 'string') {",
  '      if (sysOut.length > 0) {',
  '        sysOut = isOneShot',
  "          ? [{ type: 'text', text: sysOut }]",
  "          : [{ type: 'text', text: sysOut, cache_control: Object.assign({}, cc) }];",
  "        if (sysTexts.length) sysOut.push({ type: 'text', text: sysTexts.join('\\n\\n') });",
  '      } else if (sysTexts.length) {',
  "        const st = sysTexts.join('\\n\\n');",
  "        sysOut = isOneShot ? [{ type: 'text', text: st }] : [{ type: 'text', text: st, cache_control: Object.assign({}, cc) }];",
  '      }',
  '    } else if (Array.isArray(sysOut)) {',
  '      sysOut = sysOut',
  '        .filter(b => b != null)',
  "        .map(b => typeof b === 'string' ? { type: 'text', text: b } : Object.assign({ type: 'text' }, b));",
  '      if (!isOneShot && sysOut.length && !sysOut.some(b => b && b.cache_control)) {',
  '        const lastS = sysOut[sysOut.length - 1];',
  "        if (lastS && (lastS.text === undefined || String(lastS.text).length > 0)) {",
  '          lastS.cache_control = Object.assign({}, cc);',
  '        }',
  '      }',
  '      if (sysTexts.length) {',
  "        sysOut.push({ type: 'text', text: sysTexts.join('\\n\\n') });",
  '      }',
  '    }',
  '    const cleanedMsgs = [];',
  '    for (const m of nonSys) {',
  "      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';",
  '      let content = m.content;',
  '      if (Array.isArray(content)) {',
  '        content = content.map(b => {',
  "          if (typeof b === 'string') return { type: 'text', text: b };",
  '          const nb = Object.assign({}, b);',
  "          if (nb.type == null) nb.type = 'text';",
  '          if (isOneShot && nb.cache_control) delete nb.cache_control;',
  '          return nb;',
  '        });',
  '      } else {',
  "        content = String(content == null ? '' : content);",
  '      }',
  '      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {',
  '        const prev = cleanedMsgs[cleanedMsgs.length - 1];',
  "        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];",
  "        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];",
  '        prev.content = prevArr.concat(curArr);',
  '      } else {',
  '        cleanedMsgs.push({ role, content });',
  '      }',
  '    }',
  "    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });",
  '    if (isOneShot && Array.isArray(sysOut)) {',
  "      sysOut.forEach(b => { if (b && typeof b === 'object' && b.cache_control) delete b.cache_control; });",
  '    }',
  '    const topCc = isOneShot ? null : Object.assign({}, cc);',
  '    sanitizeAnthropicBreakpoints(sysOut !== undefined ? sysOut : null, cleanedMsgs, topCc, o.tools);',
  '    const req = {',
  '      model: directModel,',
  '      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192)',
  '    };',
  '    if (topCc) req.cache_control = topCc;',
  '    if (sysOut !== undefined) req.system = sysOut;',
  '    req.messages = cleanedMsgs;',
  '    if (o.tools !== undefined) req.tools = o.tools;',
  "    if (typeof o.temperature === 'number') req.temperature = o.temperature;",
  '    return { fam, model: directModel, req_body: req };',
  '  }',
].join('\n');

const SIBLING_TARGET_OPENROUTER_CACHE = [
  "  if (/^(?:meta|qwen|google|anthropic)\\//.test(directModel) && Array.isArray(req.messages)) {",
  '    let longestIdx = -1, longestLen = 0;',
  '    req.messages.forEach((m, i) => {',
  "      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {",
  '        longestLen = m.content.length;',
  '        longestIdx = i;',
  '      }',
  '    });',
  '    let marks = 0;',
  '    req.messages = req.messages.map((m, i) => {',
  '      if (!m) return m;',
  "      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {",
  '        marks++;',
  "        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };",
  '      }',
  "      if (i === longestIdx && typeof m.content === 'string' && marks < 4) {",
  '        marks++;',
  "        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };",
  '      }',
  '      return m;',
  '    });',
  '  }',
].join('\n');

const SIBLING_REPLACEMENT_OPENROUTER_CACHE = [
  "  if (/^anthropic\\//i.test(directModel) && Array.isArray(req.messages)) {",
  '    if (isOneShot) {',
  '      delete req.cache_control;',
  '      req.messages = req.messages.map(m => {',
  '        if (m && Array.isArray(m.content)) {',
  "          return Object.assign({}, m, { content: m.content.map(b => { if (b && typeof b === 'object' && b.cache_control) { const nb = Object.assign({}, b); delete nb.cache_control; return nb; } return b; }) });",
  '        }',
  '        return m;',
  '      });',
  '    } else {',
  "      const orCc = { type: 'ephemeral', ttl: '1h' };",
  '      req.messages = req.messages.map(m => {',
  '        if (m && Array.isArray(m.content)) {',
  '          return Object.assign({}, m, {',
  '            content: m.content.map(b => {',
  "              if (b && typeof b === 'object') {",
  '                const nb = Object.assign({}, b);',
  '                if (nb.cache_control) nb.cache_control = Object.assign({}, orCc);',
  '                return nb;',
  '              }',
  '              return b;',
  '            }),',
  '          });',
  '        }',
  '        return m;',
  '      });',
  '      let existingMarks = 0;',
  '      req.messages.forEach(m => {',
  '        if (m && Array.isArray(m.content)) {',
  "          m.content.forEach(b => { if (b && typeof b === 'object' && b.cache_control) existingMarks++; });",
  '        }',
  '      });',
  '      if (Array.isArray(req.tools)) {',
  '        req.tools = req.tools.map(t => {',
  "          if (t && typeof t === 'object' && t.cache_control) {",
  '            existingMarks++;',
  '            return Object.assign({}, t, { cache_control: Object.assign({}, orCc) });',
  '          }',
  '          return t;',
  '        });',
  '      }',
  '      let longestIdx = -1, longestLen = 0;',
  '      req.messages.forEach((m, i) => {',
  "        if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {",
  '          longestLen = m.content.length;',
  '          longestIdx = i;',
  '        }',
  '      });',
  '      let marks = existingMarks;',
  '      req.messages = req.messages.map((m, i) => {',
  '        if (!m) return m;',
  "        if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 3) {",
  '          marks++;',
  "          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };",
  '        }',
  "        if (i === longestIdx && typeof m.content === 'string' && marks < 3) {",
  '          marks++;',
  "          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: Object.assign({}, orCc) }] };",
  '        }',
  '        return m;',
  '      });',
  '      sanitizeAnthropicBreakpoints(null, req.messages, orCc, req.tools);',
  '      req.cache_control = Object.assign({}, orCc);',
  '    }',
  "  } else if (/^(?:meta|qwen|google)\\//.test(directModel) && Array.isArray(req.messages)) {",
  '    let longestIdx = -1, longestLen = 0;',
  '    req.messages.forEach((m, i) => {',
  "      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {",
  '        longestLen = m.content.length;',
  '        longestIdx = i;',
  '      }',
  '    });',
  '    let marks = 0;',
  '    req.messages = req.messages.map((m, i) => {',
  '      if (!m) return m;',
  "      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {",
  '        marks++;',
  "        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };",
  '      }',
  "      if (i === longestIdx && typeof m.content === 'string' && marks < 4) {",
  '        marks++;',
  "        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };",
  '      }',
  '      return m;',
  '    });',
  '  }',
].join('\n');

function buildSiblingOps(nodeName, nodeId) {
  return [
    { id: 'R25-SIB-BP', node: nodeName, node_id: nodeId, target: SIBLING_TARGET_SANITIZE_BP, replacement: SIBLING_REPLACEMENT_SANITIZE_BP },
    { id: 'R25-SIB-STAGE', node: nodeName, node_id: nodeId, target: SIBLING_TARGET_STAGE_AND_BODY, replacement: SIBLING_REPLACEMENT_STAGE_AND_BODY },
    { id: 'R25-SIB-ANT', node: nodeName, node_id: nodeId, target: SIBLING_TARGET_ANTHROPIC, replacement: SIBLING_REPLACEMENT_ANTHROPIC },
    { id: 'R25-SIB-OR', node: nodeName, node_id: nodeId, target: SIBLING_TARGET_OPENROUTER_CACHE, replacement: SIBLING_REPLACEMENT_OPENROUTER_CACHE },
  ];
}

// ---------------------------------------------------------------------------
// 3. Define Main Workflow OPS
// ---------------------------------------------------------------------------
const MAIN_OPS = [];

const DEB_MK_OLD_1 = "const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\\n\\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};\nconst __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-1;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};";
const DEB_MK_OLD_2 = "const __cc={type:'ephemeral'};const __sysB=s=>{const i=s.indexOf('\\n\\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};\nconst __mk=m=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text}:p):String(x.content||'')});const k=c.length-2;if(k>=0&&typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};return c;};";
const DEB_MK_NEW = "const __cc={type:'ephemeral',ttl:'1h'};const __sysB=s=>{const i=s.indexOf('\\n\\n=== DEFENSE DISCIPLINE');return i>0?[{type:'text',text:s.slice(0,i),cache_control:__cc},{type:'text',text:s.slice(i),cache_control:__cc}]:[{type:'text',text:s,cache_control:__cc}];};\nconst __mk=(m,sysN)=>{const c=m.map(x=>typeof x.content==='string'?x:{...x,content:Array.isArray(x.content)?x.content.map(p=>typeof p==='object'&&p?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:__cc}:{})}:p):String(x.content||'')});const k=c.length-1;if(k>=0){if(typeof c[k].content==='string')c[k]={role:c[k].role,content:[{type:'text',text:c[k].content,cache_control:__cc}]};else if(Array.isArray(c[k].content)&&c[k].content.length){const lb=c[k].content[c[k].content.length-1];if(lb&&typeof lb==='object')lb.cache_control=__cc;}}const refs=[];c.forEach(x=>{if(Array.isArray(x.content))x.content.forEach(p=>{if(p&&p.cache_control)refs.push(p);});});const lim=Math.max(1,3-(sysN||1));if(refs.length>lim)for(const p of refs.slice(0,refs.length-lim))delete p.cache_control;return c;};";

const DEB_BODY_OLD_WITH_MK = " if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};\n if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};\n const m=[{role:'system',content:sys},...msgs];\n if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};\n if(fam==='openrouter'&&/^anthropic\\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...__mk(msgs)]};";
const DEB_BODY_OLD_NO_MK = " if(fam==='anthropic')return {model:__AIDV(model),max_tokens:tok,system:__sysB(sys),messages:__mk(msgs),diagnostics:{previous_message_id:__DPREV}};\n if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};\n const m=[{role:'system',content:sys},...msgs];\n if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};\n if(fam==='openrouter'&&/^anthropic\\//.test(model))return {model,max_tokens:tok,messages:[{role:'system',content:__sysB(sys)},...msgs]};";
const DEB_BODY_NEW = " if(fam==='anthropic'){const __sb=__sysB(sys);return {model:__AIDV(model),max_tokens:tok,cache_control:__cc,system:__sb,messages:__mk(msgs,__sb.length),diagnostics:{previous_message_id:__DPREV}};}\n if(fam==='gemini')return {systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:tok}};\n const m=[{role:'system',content:sys},...msgs];\n if(fam==='openai')return {model,max_completion_tokens:tok,messages:m};\n if(fam==='openrouter'&&/^anthropic\\//.test(model)){const __sb=__sysB(sys);return {model,max_tokens:tok,messages:[{role:'system',content:__sb},...__mk(msgs,__sb.length).map(x=>x&&x.role==='user'&&typeof x.content==='string'?{role:'user',content:[{type:'text',text:x.content}]}:x)]};}";

const DEB_ZH_OLD = "const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\\n'):'';if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:txt(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};";
const DEB_ZH_NEW = "const __ZH=(side,prev,seat,ms)=>{try{const pb=__L[side+prev+' Build']().first().json.call.body;const raw=__L[side+prev+'B Extract']().first().json.raw;if(!pb||typeof raw!=='string'||!raw)return ms;const isAnt=Boolean(seat&&(seat.fam==='anthropic'||/^anthropic\\//i.test(String(seat.model||''))));const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?p.text:'').join('\\n'):'';const cp=c=>isAnt?(typeof c==='string'?c:Array.isArray(c)?c.map(p=>p&&typeof p.text==='string'?{type:p.type||'text',text:p.text,...(p.cache_control?{cache_control:p.cache_control}:{})}:null).filter(Boolean):''):txt(c);if(Array.isArray(pb.messages))return pb.messages.filter(m=>m&&m.role!=='system').map(m=>({role:m.role,content:cp(m.content)})).concat([{role:'assistant',content:raw}],ms);if(Array.isArray(pb.contents))return pb.contents.map(c=>({role:c&&c.role==='model'?'assistant':'user',content:Array.isArray(c&&c.parts)?c.parts.map(p=>p&&p.text||'').join('\\n'):''})).concat([{role:'assistant',content:raw}],ms);return ms;}catch(e){return ms;}};";

for (const nm of ['D1 Build', 'C1 Build', 'D2 Build', 'C2 Build', 'D3 Build', 'C3 Build', 'D4 Build', 'C4 Build']) {
  const nd = baseWfs.main.nodes.find((x) => x.name === nm);
  const tag = nm.split(' ')[0];
  const isR4 = nm === 'D4 Build' || nm === 'C4 Build';
  const noMkOr = nm === 'C3 Build' || nm === 'C4 Build';
  MAIN_OPS.push({
    id: `R25-${tag}-MK`,
    node: nm,
    node_id: nd.id,
    target: isR4 ? DEB_MK_OLD_2 : DEB_MK_OLD_1,
    replacement: DEB_MK_NEW,
  });
  MAIN_OPS.push({
    id: `R25-${tag}-BODY`,
    node: nm,
    node_id: nd.id,
    target: noMkOr ? DEB_BODY_OLD_NO_MK : DEB_BODY_OLD_WITH_MK,
    replacement: DEB_BODY_NEW,
  });
  if (/^[DC][34] Build$/.test(nm)) {
    MAIN_OPS.push({
      id: `R25-${tag}-ZH`,
      node: nm,
      node_id: nd.id,
      target: DEB_ZH_OLD,
      replacement: DEB_ZH_NEW,
    });
  }
}

// Early Alternate Build (align Anthropic cache_control to 1h + top-level cache_control; prevent 5m injection on POSTURE.head)
const eaNode = baseWfs.main.nodes.find((x) => x.name === 'Early Alternate Build');
MAIN_OPS.push({
  id: 'R25-EA-CARRY-1H',
  node: 'Early Alternate Build',
  node_id: eaNode.id,
  target: "if(/^(?:google|qwen|openai|anthropic)\\//.test(md)&&Array.isArray(o.messages)){let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });if(k>=0)o=Object.assign({},o,{messages:o.messages.map((m,i)=>i===k?{role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'} }]}:m)});}",
  replacement: "if(/^anthropic\\//i.test(md)&&Array.isArray(o.messages)){const __ac={type:'ephemeral',ttl:'1h'};const hasArrCc=o.messages.some(m=>m&&Array.isArray(m.content)&&m.content.some(b=>b&&b.cache_control));if(hasArrCc){o=Object.assign({},o,{cache_control:__ac});}else{let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });o=Object.assign({},o,{cache_control:__ac,messages:o.messages.map((m,i)=>((m&&m.role==='system'&&typeof m.content==='string'&&m.content.length>0)||i===k)?{role:m.role,content:[{type:'text',text:m.content,cache_control:__ac}]}:m)});}}else if(/^(?:google|qwen|openai)\\//.test(md)&&Array.isArray(o.messages)){let k=-1,L=0;o.messages.forEach((m,i)=>{if(m&&m.role==='user'&&typeof m.content==='string'&&m.content.length>L){L=m.content.length;k=i;} });if(k>=0)o=Object.assign({},o,{messages:o.messages.map((m,i)=>i===k?{role:m.role,content:[{type:'text',text:m.content,cache_control:{type:'ephemeral'} }]}:m)});}",
});

// QR Final
const qrfNode = baseWfs.main.nodes.find((x) => x.name === 'QR Final');
MAIN_OPS.push({
  id: 'R25-QR-FINAL-CACHE',
  node: 'QR Final',
  node_id: qrfNode.id,
  target: "  const U='YOUR ROUNDS IN THIS DEBATE:\\n\\n'+rounds+'\\n\\n=== A JUDGE\\'S QUESTION ===\\n'+(ag?'The judge quotes your earlier round '+er+': \"'+q.earlier_quote+'\"\\nand your closing round '+rd+': \"'+q.quote+'\"':'The judge quotes your round '+rd+': \"'+q.quote+'\"')+'\\nQuestion: '+question;\n  const rt=ROUTE[side];const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:U}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:U}]}:null;",
  replacement: "  const roundsHead='YOUR ROUNDS IN THIS DEBATE:\\n\\n'+rounds;\n  const qTail='\\n\\n=== A JUDGE\\'S QUESTION ===\\n'+(ag?'The judge quotes your earlier round '+er+': \"'+q.earlier_quote+'\"\\nand your closing round '+rd+': \"'+q.quote+'\"':'The judge quotes your round '+rd+': \"'+q.quote+'\"')+'\\nQuestion: '+question;\n  const U=roundsHead+qTail;\n  const rt=ROUTE[side];const __orAnt=rt.route==='openrouter'&&/^anthropic\\//i.test(String(rt.model||''));\n  const __uBlk=(rt.route==='anthropic'||__orAnt)?[{type:'text',text:roundsHead,cache_control:{type:'ephemeral'}},{type:'text',text:qTail}]:U;\n  const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:__uBlk}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:__uBlk}]}:null;",
});

// QR Follow Final
const qrffNode = baseWfs.main.nodes.find((x) => x.name === 'QR Follow Final');
MAIN_OPS.push({
  id: 'R25-QR-FOLLOW-CACHE',
  node: 'QR Follow Final',
  node_id: qrffNode.id,
  target: "  const U='YOUR ROUNDS IN THIS DEBATE:\\n\\n'+rounds+'\\n\\n=== A JUDGE\\'S QUESTION (Q'+x.n+') ===\\n'+(x.earlier_quote?'The judge quoted your earlier round '+x.earlier_round+': \"'+x.earlier_quote+'\"\\nand your closing round '+x.round+': \"'+x.quote+'\"':'The judge quoted your round '+x.round+': \"'+x.quote+'\"')+'\\nQuestion: '+x.question+'\\nYour answer: '+x.answer+'\\n\\n=== THE FOLLOW-UP OF JUDGE '+a.seat+' ===\\n'+question;\n  const rt=ROUTE[side];const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:U}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:U}]}:null;",
  replacement: "  const roundsHead='YOUR ROUNDS IN THIS DEBATE:\\n\\n'+rounds;\n  const qTail='\\n\\n=== A JUDGE\\'S QUESTION (Q'+x.n+') ===\\n'+(x.earlier_quote?'The judge quoted your earlier round '+x.earlier_round+': \"'+x.earlier_quote+'\"\\nand your closing round '+x.round+': \"'+x.quote+'\"':'The judge quoted your round '+x.round+': \"'+x.quote+'\"')+'\\nQuestion: '+x.question+'\\nYour answer: '+x.answer+'\\n\\n=== THE FOLLOW-UP OF JUDGE '+a.seat+' ===\\n'+question;\n  const U=roundsHead+qTail;\n  const rt=ROUTE[side];const __orAnt=rt.route==='openrouter'&&/^anthropic\\//i.test(String(rt.model||''));\n  const __uBlk=(rt.route==='anthropic'||__orAnt)?[{type:'text',text:roundsHead,cache_control:{type:'ephemeral'}},{type:'text',text:qTail}]:U;\n  const body=rt.route==='anthropic'?{model:rt.model,max_tokens:16000,system:SYS(side),messages:[{role:'user',content:__uBlk}]}:(rt.route&&rt.route!=='skip')?{model:rt.model,max_tokens:16000,messages:[{role:'system',content:SYS(side)},{role:'user',content:__uBlk}]}:null;",
});

// ---------------------------------------------------------------------------
// 4. Apply OPS across Main + 4 Siblings, verify compile, guardrails, helper parity, and revert
// ---------------------------------------------------------------------------
const WORKFLOW_SPECS = {
  main: { ops: MAIN_OPS, candFile: 'wf_main_rev25_candidate.json', revertFile: 'revert_main_rev25.json', patchFile: 'patch_rev25_main.json' },
  ppj: { ops: buildSiblingOps(BASES.ppj.prepNode, baseWfs.ppj.nodes.find((n) => n.name === BASES.ppj.prepNode).id), candFile: 'wf_ppj_rev25_candidate.json', revertFile: 'revert_ppj_rev25.json', patchFile: 'patch_rev25_ppj.json' },
  direct: { ops: buildSiblingOps(BASES.direct.prepNode, baseWfs.direct.nodes.find((n) => n.name === BASES.direct.prepNode).id), candFile: 'wf_direct_rev25_candidate.json', revertFile: 'revert_direct_rev25.json', patchFile: 'patch_rev25_direct.json' },
  early_alt: { ops: buildSiblingOps(BASES.early_alt.prepNode, baseWfs.early_alt.nodes.find((n) => n.name === BASES.early_alt.prepNode).id), candFile: 'wf_early_alt_rev25_candidate.json', revertFile: 'revert_early_alt_rev25.json', patchFile: 'patch_rev25_early_alt.json' },
  cure: { ops: buildSiblingOps(BASES.cure.prepNode, baseWfs.cure.nodes.find((n) => n.name === BASES.cure.prepNode).id), candFile: 'wf_cure_rev25_candidate.json', revertFile: 'revert_cure_rev25.json', patchFile: 'patch_rev25_cure.json' },
};

const allReplacementsText = [];
const candWfs = {};
const candCanons = {};
const manifestWorkflows = {};
const generatedFiles = {};

for (const [wfKey, spec] of Object.entries(WORKFLOW_SPECS)) {
  const baseWf = baseWfs[wfKey];
  const candWf = JSON.parse(rawDocs[wfKey]);
  const touchedNames = [...new Set(spec.ops.map((o) => o.node))];
  const beforeCode = {};
  const afterCode = {};

  for (const nm of touchedNames) {
    beforeCode[nm] = candWf.nodes.find((x) => x.name === nm).parameters.jsCode;
  }
  for (const op of spec.ops) {
    const nd = candWf.nodes.find((x) => x.name === op.node);
    assert(nd, `Missing node ${op.node} in ${wfKey}`);
    if (op.node_id) assert.strictEqual(nd.id, op.node_id, `Node ID mismatch for ${wfKey}:${op.node}`);
    nd.parameters.jsCode = applyOp(nd.parameters.jsCode, op);
    allReplacementsText.push(op.replacement);
  }
  for (const nm of touchedNames) {
    afterCode[nm] = candWf.nodes.find((x) => x.name === nm).parameters.jsCode;
    new vm.Script('(async function(){\n' + afterCode[nm] + '\n})');
  }

  const candJson = JSON.stringify(candWf, null, 2);
  const candPath = path.join(OUT_DIR, spec.candFile);
  fs.writeFileSync(candPath, candJson, 'utf8');
  const candCanon = canonMd5(candWf);
  candWfs[wfKey] = candWf;
  candCanons[wfKey] = candCanon;

  const patchObj = {
    package: 'REVISION 25 (REV25-ANTHROPIC-CACHING-QR-FIX)',
    workflow: wfKey,
    base: {
      path: BASES[wfKey].rel,
      id: baseWf.id || BASES[wfKey].id,
      versionId: baseWf.versionId,
      canon_md5: baseCanons[wfKey].md5,
      canon_bytes: baseCanons[wfKey].bytes,
    },
    target: {
      canon_md5: candCanon.md5,
      canon_bytes: candCanon.bytes,
    },
    ops: spec.ops,
  };
  const patchPath = path.join(OUT_DIR, spec.patchFile);
  fs.writeFileSync(patchPath, JSON.stringify(patchObj, null, 2), 'utf8');

  const revertObj = {
    package: 'REVISION 25 (REV25-ANTHROPIC-CACHING-QR-FIX)',
    workflow: wfKey,
    reverts_to: {
      path: BASES[wfKey].rel,
      id: baseWf.id || BASES[wfKey].id,
      versionId: baseWf.versionId,
      canon_md5: baseCanons[wfKey].md5,
      canon_bytes: baseCanons[wfKey].bytes,
    },
    nodes: touchedNames.map((name) => ({
      name,
      id: baseWf.nodes.find((x) => x.name === name).id,
      before_sha256: sha256hex(beforeCode[name]),
      after_sha256: sha256hex(afterCode[name]),
      jsCode: beforeCode[name],
    })),
  };
  const revertPath = path.join(OUT_DIR, spec.revertFile);
  fs.writeFileSync(revertPath, JSON.stringify(revertObj, null, 2), 'utf8');

  // Verify exact byte-for-byte revert round-trip
  const revWf = JSON.parse(candJson);
  for (const rn of revertObj.nodes) {
    revWf.nodes.find((x) => x.name === rn.name).parameters.jsCode = rn.jsCode;
  }
  const revCanon = canonMd5(revWf);
  assert.strictEqual(revCanon.md5, baseCanons[wfKey].md5, `Revert canon_md5 mismatch for ${wfKey}`);
  assert.strictEqual(revCanon.bytes, baseCanons[wfKey].bytes, `Revert canon_bytes mismatch for ${wfKey}`);

  const nodeHashes = {};
  for (const nm of touchedNames) {
    nodeHashes[nm] = {
      id: baseWf.nodes.find((x) => x.name === nm).id,
      before_len: beforeCode[nm].length,
      after_len: afterCode[nm].length,
      before_sha256: sha256hex(beforeCode[nm]),
      after_sha256: sha256hex(afterCode[nm]),
    };
  }
  manifestWorkflows[wfKey] = {
    id: baseWf.id || BASES[wfKey].id,
    base_versionId: baseWf.versionId,
    base_canon_md5: baseCanons[wfKey].md5,
    base_canon_bytes: baseCanons[wfKey].bytes,
    cand_canon_md5: candCanon.md5,
    cand_canon_bytes: candCanon.bytes,
    ops_count: spec.ops.length,
    nodes_modified: touchedNames,
    node_hashes: nodeHashes,
    revert_exact_match: true,
  };
  for (const fRel of [spec.candFile, spec.patchFile, spec.revertFile]) {
    const fPath = path.join(OUT_DIR, fRel);
    generatedFiles[fRel] = {
      bytes: fs.statSync(fPath).size,
      sha256_16: sha256hex(fs.readFileSync(fPath)).slice(0, 16),
    };
  }
}

// Assert Guardrails on ALL replacement text
const combinedAdded = allReplacementsText.join('\n');
const guardChecks = {
  emDash: (combinedAdded.match(/\u2014/g) || []).length,
  cr: (combinedAdded.match(/\r/g) || []).length,
  r040: (combinedAdded.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length,
  // Check no hardcoded model IDs introduced (note /^anthropic\// regex is allowed only as provider prefix check, verify zero full model slugs)
  s3: (combinedAdded.match(/\b(claude-(?:opus|sonnet|haiku|3)|gpt-|gemini-|grok-|deepseek-|qwen4|mimo-|muse-spark)\b/gi) || []).length,
};
for (const [k, v] of Object.entries(guardChecks)) {
  assert.strictEqual(v, 0, `Guardrail violation: ${k}=${v}`);
}

// Verify 100% byte-identical helper logic across all 4 siblings (everything before order declaration!)
const siblingHelpers = ['ppj', 'direct', 'early_alt', 'cure'].map((k) => {
  const prepName = BASES[k].prepNode;
  const code = candWfs[k].nodes.find((n) => n.name === prepName).parameters.jsCode;
  const splitAt = code.search(/\nconst (?:PPJ_ORDER|ORDER|EA_ORDER|CURE_MAP)\b/);
  assert(splitAt > 0, `Missing tail order marker in ${prepName}`);
  return { k, helper: code.slice(0, splitAt), helperSha256: sha256hex(code.slice(0, splitAt)) };
});
for (let i = 1; i < siblingHelpers.length; i++) {
  assert.strictEqual(
    siblingHelpers[i].helper,
    siblingHelpers[0].helper,
    `Sibling helper mismatch between ppj and ${siblingHelpers[i].k}`
  );
}

// Verify Main Shared Library unchanged
const candLibCode = candWfs.main.nodes.find((n) => n.name === 'Shared Library').parameters.jsCode;
assert.strictEqual(sha256hex(candLibCode), sha256hex(baseLibCode), 'Shared Library should be byte-identical');

// Write s1_verbatim_diffs.md
const diffLines = [
  '# Revision 25 (`REV25-ANTHROPIC-CACHING-QR-FIX`, `#794` / `#795` / `#796`) Verbatim Diffs',
  '',
  `- Child Workflow (\`${BASES.child.rel}\`, \`versionId=${baseWfs.child.versionId}\`, \`canon_md5=${baseCanons.child.md5}\`): UNCHANGED (\`child_changed=false\`; \`R2 Alternate Build\` uses \`LIB[3303]\` which already sets \`1h\` TTL).`,
  `- Shared Library (\`lib_sha16=${baseLibSha16}\`): UNCHANGED (\`shared_library_changed=false\`).`,
  `- Guardrails on all replacement code: \`${JSON.stringify(guardChecks)}\`.`,
  `- Sibling \`Prepare * Request\` shared helper (\`ppj\` / \`direct\` / \`early_alt\` / \`cure\`): BYTE-IDENTICAL (\`sha256=${siblingHelpers[0].helperSha256}\`, \`len=${siblingHelpers[0].helper.length}\`).`,
  '',
  '## Workflow Hashes',
  '',
];
for (const [k, mw] of Object.entries(manifestWorkflows)) {
  diffLines.push(`- **${k}** (\`${mw.id}\`, \`base=${mw.base_versionId}\`): \`${mw.base_canon_md5}\` (${mw.base_canon_bytes} B) -> \`${mw.cand_canon_md5}\` (${mw.cand_canon_bytes} B), nodes: ${mw.nodes_modified.join(', ')}`);
}
diffLines.push('');

// Print sibling common ops once + per-node Main ops
diffLines.push('## Sibling `Prepare * Request` Shared Helper Ops (Applied Identically to PPJ, Direct, Early Alt, Cure)');
diffLines.push('');
for (const op of WORKFLOW_SPECS.ppj.ops) {
  diffLines.push(`### \`${op.id}\``);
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

diffLines.push('## Main Workflow Ops (`moMxiV4Irg1uRBZN`, on top of Rev 24 `8b76915a`)');
diffLines.push('');
for (const op of MAIN_OPS) {
  diffLines.push(`### \`${op.node}\` -- \`${op.id}\``);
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
generatedFiles['s1_verbatim_diffs.md'] = {
  bytes: fs.statSync(diffsPath).size,
  sha256_16: sha256hex(fs.readFileSync(diffsPath)).slice(0, 16),
};

const manifest = {
  package: 'REVISION 25 (REV25-ANTHROPIC-CACHING-QR-FIX)',
  strictly_offline: true,
  scope: 'Anthropic prompt caching 1h TTL + top-level auto-caching with 400-error guardrails across 4 sibling sub-workflows and Main (debater R1-R4 __ZH + 1h + auto-cache + D4/C4 c.length-1 + C3/C4 __mk, Early Alternate __carry 1h, QR Final/Follow rounds caching), plus QR Ask/Follow system-message drop fix and one-shot stage exclusion (synthesis, diagnostic, accept*/lazy_accept*).',
  base_child: {
    path: BASES.child.rel,
    id: BASES.child.id,
    versionId: baseWfs.child.versionId,
    canon_md5: baseCanons.child.md5,
    canon_bytes: baseCanons.child.bytes,
  },
  child_changed: false,
  shared_library_changed: false,
  lib_sha16: baseLibSha16,
  sibling_helper_parity: {
    identical: true,
    helper_len: siblingHelpers[0].helper.length,
    helper_sha256: siblingHelpers[0].helperSha256,
  },
  guardrails: guardChecks,
  workflows: manifestWorkflows,
  files: generatedFiles,
};

const manifestPath = path.join(OUT_DIR, 'manifest_rev25_anthropic_caching.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  lib_sha16: baseLibSha16,
  child_changed: false,
  shared_library_changed: false,
  sibling_helper_sha256: siblingHelpers[0].helperSha256,
  guardrails: guardChecks,
  workflows: Object.fromEntries(Object.entries(manifestWorkflows).map(([k, v]) => [k, { base: v.base_canon_md5, cand: v.cand_canon_md5, ops: v.ops_count, nodes: v.nodes_modified }])),
}, null, 2));
