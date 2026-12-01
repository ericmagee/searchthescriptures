#!/usr/bin/env node
'use strict';
// candidate/verify_rev15.js
// Full static, hygiene, AST free-symbol, repack, Child rebuild, manual-pointer, and real Run 43666 VM verification for REV15-43666.
// LOCAL STAGING ONLY -- ZERO LIVE N8N OR SUPABASE WRITES.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { execFileSync } = require('child_process');
const C = require('../tools/libcore');
const { unpack } = require('../tools/unpack_lib');

const ROOT = path.resolve(__dirname, '..');
const SNAP = path.join(ROOT, 'live_snapshots');
const CAND = path.join(ROOT, 'candidate');
const AUDIT = path.join(ROOT, 'inputs', 'audit_43666');

const BASE_PATH = path.join(SNAP, 'wf_main_rev14_1_readback.json');
const CAND_PATH = path.join(CAND, 'wf_main_rev15_candidate.json');
const CHILD_PATH = path.join(SNAP, 'wf_child_rev14_readback.json');
const REVERT_PATH = path.join(CAND, 'revert_rev15.json');
const PATCH_PATH = path.join(CAND, 'patch_rev15.json');
const BUILD_PATH = path.join(CAND, 'build_rev15.py');

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail = '') {
  if (cond) passed++;
  else {
    failed++;
    failures.push(`${name}${detail ? ': ' + detail : ''}`);
  }
}

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function makeDollarMock(nodeOutputs = {}, customData = {}) {
  const map = new Map();
  for (const [k, v] of Object.entries(nodeOutputs)) map.set(k, v);
  const fn = function (nodeName) {
    if (!map.has(nodeName)) {
      return {
        isExecuted: false,
        all: () => [],
        first: () => { throw new Error(`Mock node not found/executed: ${nodeName}`); },
        itemMatching: () => { throw new Error(`Mock node itemMatching missing: ${nodeName}`); },
        params: { jsCode: '' }
      };
    }
    const spec = map.get(nodeName);
    if (typeof spec === 'function') return spec();
    if (spec && typeof spec === 'object' && ('isExecuted' in spec || 'params' in spec)) return spec;
    const arr = Array.isArray(spec) ? spec : [spec];
    const items = arr.map(x => (x && typeof x === 'object' && 'json' in x ? x : { json: x }));
    return {
      isExecuted: true,
      all: () => items,
      first: () => items[0],
      itemMatching: idx => items[idx] || items[0],
      params: { jsCode: '' }
    };
  };
  fn.customData = customData;
  return fn;
}

async function evalCodeNode(jsCode, { $inputItems = [{}], nodes = {}, executionId = '43666' } = {}) {
  const customData = {};
  const wrappedItems = $inputItems.map(x => (x && typeof x === 'object' && 'json' in x ? x : { json: x }));
  const $ = makeDollarMock(nodes, customData);
  const $input = {
    all: () => wrappedItems,
    first: () => wrappedItems[0],
    item: wrappedItems[0]
  };
  const $json = wrappedItems[0] ? wrappedItems[0].json : {};
  const $execution = {
    id: executionId,
    customData: {
      get: k => customData[k],
      set: (k, v) => { customData[k] = v; }
    }
  };
  const fn = new Function('$', '$input', '$json', '$execution', 'items', `return (async () => {\n${jsCode}\n})();`);
  return await fn($, $input, $json, $execution, wrappedItems);
}

// Tokenizer + free-symbol analyzer (identical semantics to verify_rev14_1.js)
const KWS = new Set('abstract arguments async await break case catch class const continue debugger default delete do else enum eval export extends false final finally float for function goto if implements import in instanceof int interface let long native new null package private protected public return short static super switch this throw true try typeof var void volatile while with yield'.split(' '));
const RE_KWS = new Set(['return', 'throw', 'typeof', 'void', 'delete', 'in', 'of', 'instanceof', 'new', 'case', 'else', 'do', 'await', 'yield']);

function tokenizeJS(src) {
  const toks = [];
  let i = 0;
  const n = src.length;
  let lastSig = null;
  const parenStack = [];
  const couldPrecedeExprAfterParen = () => parenStack.length && parenStack[parenStack.length - 1] === 'cond';

  while (i < n) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '/' && src[i + 1] === '/') { i += 2; while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    if (ch === '"' || ch === "'") {
      const q = ch; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') i++; i++; }
      i++; lastSig = { type: 'lit', val: 'str' }; toks.push(lastSig); continue;
    }
    if (ch === '`') {
      const stack = [{ kind: 'tpl' }];
      i++;
      while (i < n && stack.length) {
        const top = stack[stack.length - 1];
        if (top.kind === 'tpl') {
          if (src[i] === '\\') { i += 2; continue; }
          if (src[i] === '`') { i++; stack.pop(); continue; }
          if (src[i] === '$' && src[i + 1] === '{') {
            i += 2;
            toks.push({ type: 'punct', val: '(' });
            stack.push({ kind: 'expr', depth: 1, last: { type: 'punct', val: '(' } });
            continue;
          }
          i++;
        } else {
          const c = src[i];
          if (/\s/.test(c)) { i++; continue; }
          if (c === '/' && src[i + 1] === '/') { i += 2; while (i < n && src[i] !== '\n') i++; continue; }
          if (c === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
          if (c === '"' || c === "'") {
            const q = c; i++; while (i < n && src[i] !== q) { if (src[i] === '\\') i++; i++; } i++;
            top.last = { type: 'lit', val: 'str' }; toks.push(top.last); continue;
          }
          if (c === '`') { stack.push({ kind: 'tpl' }); i++; continue; }
          if (c === '{') { top.depth++; top.last = { type: 'punct', val: '{' }; toks.push(top.last); i++; continue; }
          if (c === '}') {
            top.depth--;
            if (top.depth === 0) {
              toks.push({ type: 'punct', val: ')' });
              i++; stack.pop(); continue;
            }
            top.last = { type: 'punct', val: '}' }; toks.push(top.last); i++; continue;
          }
          if (c === '/' && ((top.last.type === 'kw' && RE_KWS.has(top.last.val)) || (top.last.type === 'punct' && top.last.val !== ')' && top.last.val !== ']' && top.last.val !== '++' && top.last.val !== '--'))) {
            i++; let inCls = false;
            while (i < n) {
              if (src[i] === '\\') { i += 2; continue; }
              if (src[i] === '[') inCls = true;
              else if (src[i] === ']' && inCls) inCls = false;
              else if (src[i] === '/' && !inCls) { i++; break; }
              i++;
            }
            while (i < n && /[a-z]/i.test(src[i])) i++;
            top.last = { type: 'lit', val: 're' }; toks.push(top.last); continue;
          }
          if (/[A-Za-z_$]/.test(c)) {
            let j = i + 1; while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
            const w = src.slice(i, j);
            top.last = { type: KWS.has(w) ? 'kw' : 'id', val: w }; toks.push(top.last); i = j; continue;
          }
          if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
            let j = i + 1; while (j < n && /[0-9a-fA-FxXoObBn_.eE]/.test(src[j])) j++;
            top.last = { type: 'lit', val: 'num' }; toks.push(top.last); i = j; continue;
          }
          let p = c;
          for (const op of ['===', '!==', '>>>', '...', '??=', '||=', '&&=', '**=', '==', '!=', '<=', '>=', '=>', '++', '--', '&&', '||', '??', '?.', '**', '<<', '>>', '+=', '-=', '*=', '/=', '%=']) {
            if (src.startsWith(op, i)) { p = op; break; }
          }
          top.last = { type: 'punct', val: p }; toks.push(top.last); i += p.length;
        }
      }
      lastSig = { type: 'lit', val: 'tpl' }; toks.push(lastSig); continue;
    }
    const allowRe = lastSig === null ||
      (lastSig.type === 'kw' && RE_KWS.has(lastSig.val)) ||
      (lastSig.type === 'punct' && lastSig.val !== ']' && lastSig.val !== '++' && lastSig.val !== '--' && (lastSig.val !== ')' || couldPrecedeExprAfterParen()));
    if (ch === '/' && allowRe) {
      i++; let inCls = false;
      while (i < n) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === '[') inCls = true;
        else if (src[i] === ']' && inCls) inCls = false;
        else if (src[i] === '/' && !inCls) { i++; break; }
        i++;
      }
      while (i < n && /[a-z]/i.test(src[i])) i++;
      lastSig = { type: 'lit', val: 're' }; toks.push(lastSig); continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1; while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
      const w = src.slice(i, j);
      lastSig = { type: KWS.has(w) ? 'kw' : 'id', val: w }; toks.push(lastSig); i = j; continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i + 1; while (j < n && /[0-9a-fA-FxXoObBn_.eE]/.test(src[j])) j++;
      lastSig = { type: 'lit', val: 'num' }; toks.push(lastSig); i = j; continue;
    }
    if (ch === '(') {
      parenStack.push(lastSig && lastSig.type === 'kw' && /^(if|while|for|with)$/.test(lastSig.val) ? 'cond' : 'expr');
      lastSig = { type: 'punct', val: '(' }; toks.push(lastSig); i++; continue;
    }
    if (ch === ')') {
      parenStack.pop();
      lastSig = { type: 'punct', val: ')' }; toks.push(lastSig); i++; continue;
    }
    let p = ch;
    for (const op of ['===', '!==', '>>>', '...', '??=', '||=', '&&=', '**=', '==', '!=', '<=', '>=', '=>', '++', '--', '&&', '||', '??', '?.', '**', '<<', '>>', '+=', '-=', '*=', '/=', '%=']) {
      if (src.startsWith(op, i)) { p = op; break; }
    }
    lastSig = { type: 'punct', val: p }; toks.push(lastSig); i += p.length;
  }
  return toks;
}

const BUILTINS = new Set('Array Boolean Buffer console Date decodeURI decodeURIComponent encodeURI encodeURIComponent Error EvalError eval Fetch fetch Function global globalThis Infinity Intl isFinite isNaN JSON Map Math NaN Number Object parseFloat parseInt Promise Proxy RangeError ReferenceError Reflect RegExp Set setTimeout clearTimeout String Symbol SyntaxError TypeError URIError URL URLSearchParams undefined unescape WeakMap WeakSet require module exports process'.split(' '));
const N8N_GLOBALS = new Set('$ $input $json $execution $item $items $workflow $node $now $today $prevNode $runIndex $itemIndex $vars $env items'.split(' '));

function analyzeFree(src) {
  const toks = tokenizeJS(src);
  const declared = new Set();
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.type === 'kw' && (t.val === 'const' || t.val === 'let' || t.val === 'var')) {
      let j = i + 1, bd = 0, pd = 0, kd = 0, inInit = false;
      while (j < toks.length) {
        const x = toks[j];
        if (!inInit) {
          if (x.type === 'id') {
            const nx = toks[j + 1];
            if (!(nx && nx.type === 'punct' && nx.val === ':')) declared.add(x.val);
          } else if (x.type === 'punct') {
            if (x.val === '{') bd++; else if (x.val === '}') { if (bd === 0) break; bd--; }
            else if (x.val === '[') kd++; else if (x.val === ']') { if (kd === 0) break; kd--; }
            else if (x.val === '(') pd++; else if (x.val === ')') { if (pd === 0) break; pd--; }
            else if (x.val === '=' && bd === 0 && kd === 0 && pd === 0) inInit = true;
            else if (x.val === '=' && (bd > 0 || kd > 0)) {
              j++; let b2 = 0, p2 = 0, k2 = 0;
              while (j < toks.length) {
                const y = toks[j];
                if (y.type === 'punct') {
                  if (y.val === '{') b2++; else if (y.val === '}') { if (b2 === 0) { j--; break; } b2--; }
                  else if (y.val === '(') p2++; else if (y.val === ')') { if (p2 === 0) { j--; break; } p2--; }
                  else if (y.val === '[') k2++; else if (y.val === ']') { if (k2 === 0) { j--; break; } k2--; }
                  else if (y.val === ',' && b2 === 0 && p2 === 0 && k2 === 0) break;
                }
                j++;
              }
            } else if (x.val === ';') break;
          } else if (x.type === 'kw' && (x.val === 'in' || x.val === 'of')) break;
        } else {
          if (x.type === 'punct') {
            if (x.val === '{') bd++; else if (x.val === '}') { if (bd === 0) break; bd--; }
            else if (x.val === '[') kd++; else if (x.val === ']') { if (kd === 0) break; kd--; }
            else if (x.val === '(') pd++; else if (x.val === ')') { if (pd === 0) break; pd--; }
            else if (x.val === ',' && bd === 0 && kd === 0 && pd === 0) inInit = false;
            else if (x.val === ';' && bd === 0 && kd === 0 && pd === 0) break;
          }
        }
        j++;
      }
    }
    if (t.type === 'kw' && (t.val === 'function' || t.val === 'class')) {
      let j = i + 1;
      if (toks[j] && toks[j].type === 'punct' && toks[j].val === '*') j++;
      if (toks[j] && toks[j].type === 'id') { declared.add(toks[j].val); j++; }
      if (t.val === 'function' && toks[j] && toks[j].type === 'punct' && toks[j].val === '(') {
        let d = 1; j++;
        while (j < toks.length && d > 0) {
          if (toks[j].type === 'punct' && toks[j].val === '(') d++;
          else if (toks[j].type === 'punct' && toks[j].val === ')') { d--; if (d === 0) break; }
          else if (toks[j].type === 'id') {
            const nx = toks[j + 1];
            if (!(nx && nx.type === 'punct' && nx.val === ':')) declared.add(toks[j].val);
          }
          j++;
        }
      }
    }
    if (t.type === 'kw' && t.val === 'catch' && toks[i + 1] && toks[i + 1].val === '(') {
      let j = i + 2, d = 1;
      while (j < toks.length && d > 0) {
        if (toks[j].val === '(') d++; else if (toks[j].val === ')') d--;
        else if (toks[j].type === 'id') declared.add(toks[j].val);
        j++;
      }
    }
    if (t.type === 'punct' && t.val === '=>') {
      if (i > 0 && toks[i - 1].type === 'id') declared.add(toks[i - 1].val);
      else if (i > 0 && toks[i - 1].type === 'punct' && toks[i - 1].val === ')') {
        let d = 1, j = i - 2;
        while (j >= 0 && d > 0) {
          if (toks[j].val === ')') d++;
          else if (toks[j].val === '(') { d--; if (d === 0) break; }
          else if (toks[j].type === 'id') {
            const nx = toks[j + 1];
            if (!(nx && nx.type === 'punct' && nx.val === ':')) declared.add(toks[j].val);
          }
          j--;
        }
      }
    }
  }
  const free = [];
  const seen = new Set();
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.type !== 'id') continue;
    const prev = toks[i - 1], next = toks[i + 1];
    if (prev && prev.type === 'punct' && (prev.val === '.' || prev.val === '?.')) continue;
    if (prev && prev.type === 'punct' && (prev.val === '{' || prev.val === ',') && next && next.type === 'punct' && next.val === ':') continue;
    if (next && next.type === 'punct' && next.val === ':') continue;
    if (prev && prev.type === 'kw' && prev.val === 'typeof') continue;
    if (BUILTINS.has(t.val) || N8N_GLOBALS.has(t.val) || declared.has(t.val)) continue;
    if (!seen.has(t.val)) { seen.add(t.val); free.push(t.val); }
  }
  return free;
}

function buildMapSource(parts, nodeName) {
  return C.rebuild(parts.lines, parts.map[nodeName]);
}

function runStaticAudit() {
  for (const [lbl, fp] of [
    ['cand_main', CAND_PATH],
    ['revert', REVERT_PATH],
    ['patch', PATCH_PATH],
    ['build', BUILD_PATH],
    ['verify', __filename]
  ]) {
    const raw = fs.readFileSync(fp, 'utf8');
    check(`hygiene_${lbl}_no_cr`, !raw.includes('\r'));
    check(`hygiene_${lbl}_no_raw_emdash`, !raw.includes('\u2014'));
  }

  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const candRaw = fs.readFileSync(CAND_PATH, 'utf8');
  const baseWf = C.loadWorkflow(baseRaw).wf;
  const candWf = C.loadWorkflow(candRaw).wf;
  const rev = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  const patch = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));

  // Rulings 382/383 + Manual 04.0 compliance across patch replacements
  const dgLeak = (patch.ops || []).some(op => /\bDG-\d+\b|drift_guards|drift guard/i.test(op.replace || ''));
  const reasonLeak = (patch.ops || []).some(op => /reasoning_effort|thinkingConfig/i.test(op.replace || ''));
  check('rule_382_383_no_drift_guard_injection', !dgLeak);
  check('manual_04_0_zero_reasoning_fields', !reasonLeak);

  check('meta_id_and_versionId', candWf.id === 'moMxiV4Irg1uRBZN' && candWf.versionId === '9cef8c8d-127e-4ac0-94e5-2fd81bafcb6b');
  check('nodes_count_unchanged_495', baseWf.nodes.length === 495 && candWf.nodes.length === 495);
  check('conns_identical', JSON.stringify(baseWf.connections) === JSON.stringify(candWf.connections));
  check('revert_hashes_match', rev.base_file_sha256 === sha256(baseRaw) && rev.cand_file_sha256 === sha256(candRaw));
  check('revert_modified_only_two_nodes',
    rev.added_nodes.length === 0 &&
    rev.modified_nodes.slice().sort().join(',') === 'Assume Check Record,Shared Library'
  );

  // Full revert round-trip check
  const snapMap = Object.fromEntries(rev.base_snapshot_nodes.map(n => [n.name, n]));
  const restored = JSON.parse(JSON.stringify(candWf));
  restored.nodes = restored.nodes.map(n => snapMap[n.name] || n);
  restored.connections = rev.base_snapshot_connections;
  check('revert_restores_exact_base_wf', JSON.stringify(restored) === JSON.stringify(baseWf));

  const unBase = unpack(BASE_PATH, null);
  const unMain = unpack(CAND_PATH, null);
  check('unpack_main_V1..V5_ok', unMain.report.ok && unMain.report.lib_lines === 3953 && unMain.report.lib_sha16 === unMain.report.header_sha, JSON.stringify(unMain.report));
  const unChild = unpack(CHILD_PATH, null, { libFrom: CAND_PATH });
  check('unpack_child_V4b_V5_ok', unChild.report.ok, JSON.stringify(unChild.report));

  try {
    const ptrOut = execFileSync('python', [
      path.join(ROOT, 'tools', 'verify_manual_pointers.py'),
      '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
      '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
      '--main-wf', CAND_PATH
    ], { stdio: 'pipe', encoding: 'utf8' });
    const ptrJson = JSON.parse(ptrOut);
    check('verify_manual_pointers_0_findings', ptrJson.ok === true && ptrJson.pointer_findings_count === 0);
  } catch (e) {
    check('verify_manual_pointers_0_findings', false, e.stdout || e.stderr || e.message);
  }

  const SAFE_PREEXISTING = new Set(['PRS_LB', 'psGrades', 'LB_REF', 'DRV_TL_STOP', 'DRV_SRC', 'get', 'eah_blk', 'first', 'second', 'REFP']);
  const mapViolations = [];
  for (const [k, ent] of Object.entries(unMain.parts.map)) {
    const src = C.rebuild(unMain.parts.lines, ent);
    check(`compile_map_${k}`, C.compileCheck(src, `MAP:${k}`) === null);
    const bad = analyzeFree(src).filter(id => !SAFE_PREEXISTING.has(id));
    if (bad.length) mapViolations.push(`MAP[${k}]:${bad.join(',')}`);
  }
  check('audit_all_82_map_zero_undeclared_symbols', mapViolations.length === 0, mapViolations.join('; '));

  const subPaths = [
    ['child', CHILD_PATH],
    ['direct', path.join(SNAP, 'wf_direct_llm_call_rev14_readback.json')],
    ['ppj', path.join(SNAP, 'wf_ppj_rev14_readback.json')],
    ['cure', path.join(SNAP, 'wf_cure_rev14_readback.json')],
    ['early_alt', path.join(SNAP, 'wf_early_alt_rev14_readback.json')]
  ];
  const nodeViolations = [];
  const exprErrs = [];
  const missingNodeRefs = [];
  for (const [tag, wfObj] of [['main', candWf], ...subPaths.map(([t, p]) => [t, JSON.parse(fs.readFileSync(p, 'utf8'))])]) {
    const names = new Set((wfObj.nodes || []).map(n => n.name));
    const walkExpr = (v, p) => {
      if (typeof v === 'string' && v.startsWith('={{')) {
        const inner = v.slice(3, -2);
        if (inner.includes('}}')) exprErrs.push(`${tag}:${p} adjacent }}`);
        try { new Function('$json', '$', '$input', '$execution', `return (${inner});`); }
        catch (e) { exprErrs.push(`${tag}:${p} ${e.message}`); }
        for (const m of inner.matchAll(/\$\(\s*['"]([^'"]+)['"]\s*\)/g)) {
          if (!names.has(m[1])) missingNodeRefs.push(`${tag}:${p} -> ${m[1]}`);
        }
      } else if (Array.isArray(v)) v.forEach((x, i) => walkExpr(x, `${p}[${i}]`));
      else if (v && typeof v === 'object') for (const [k, val] of Object.entries(v)) walkExpr(val, `${p}.${k}`);
    };
    for (const n of wfObj.nodes || []) {
      walkExpr(n.parameters, n.name);
      if (n.type !== 'n8n-nodes-base.code' || !n.parameters || typeof n.parameters.jsCode !== 'string') continue;
      if (n.name === 'Shared Library') continue;
      check(`compile_${tag}_${n.name}`, C.compileCheck(n.parameters.jsCode, `${tag}:${n.name}`) === null);
      const src = (unMain.parts.map[n.name] && (tag === 'main' || tag === 'child'))
        ? C.rebuild(unMain.parts.lines, unMain.parts.map[n.name])
        : n.parameters.jsCode;
      const bad = analyzeFree(src).filter(id => !SAFE_PREEXISTING.has(id));
      if (bad.length) nodeViolations.push(`${tag}:${n.name}:${bad.join(',')}`);
    }
  }
  check('audit_all_code_nodes_zero_undeclared_symbols', nodeViolations.length === 0, nodeViolations.join('; '));
  check('audit_all_exprs_compile_clean', exprErrs.length === 0, exprErrs.join('; '));
  check('audit_all_expr_node_refs_exist', missingNodeRefs.length === 0, missingNodeRefs.join('; '));

  return { baseWf, candWf, unBase, unMain };
}

async function runReplayAndControls({ baseWf, candWf, unBase, unMain }) {
  const elog = JSON.parse(fs.readFileSync(path.join(AUDIT, 'enforcer_log.json'), 'utf8'));
  const dr = JSON.parse(fs.readFileSync(path.join(AUDIT, 'debate_row.json'), 'utf8'));
  const jrows = JSON.parse(fs.readFileSync(path.join(AUDIT, 'judgments.json'), 'utf8'));
  const judgeFiles = ['1308_sol62.md', '1309_grok.md', '1310_sol.md', 'removed_0_qwen4max.md'].map(f => ({
    file: f,
    seat: f.includes('sol62') ? 'sol62' : f.includes('grok') ? 'grok' : f.includes('removed') ? 'qwen4max' : 'sol',
    raw: fs.readFileSync(path.join(AUDIT, 'judges', f), 'utf8')
  }));

  const R43666 = {
    CR1: dr.claude_r1 || '', DR1: dr.engine_r1 || '',
    CR2: dr.claude_r2 || '', DR2: dr.engine_r2 || '',
    CR3: dr.challenger_r3 || '', DR3: dr.engine_r3 || '',
    CR4: dr.challenger_r4 || '', DR4: dr.defender_r4 || ''
  };

  // Extract cited verses + lexicon from first E-ASSUME prompt
  const p4 = elog.find(x => x.rule === 'E-ASSUME').prompt_sent;
  const idxD = p4.indexOf('######## EVERY VERSE THE DEFENDER QUOTED');
  const idxL = p4.indexOf('######## [L2] LEXICON ENTRIES FOR PRESSED VERSES');
  const vLines = p4.slice(idxD, idxL).split('\n').filter(l => /:\s*"/.test(l)).map(l => {
    const m = l.match(/:\s*"([\s\S]*)"$/);
    return m ? m[1] : l;
  });
  const lLines = p4.slice(idxL).split('\n').filter(l => /^[GH]\d+\b/.test(l));
  const lEls = [];
  for (const ln of lLines) {
    lEls.push(ln);
    const cIdx = ln.indexOf(': ');
    if (cIdx > 0) lEls.push(ln.slice(cIdx + 2));
  }
  const citedRows = [];
  const seenV = new Set();
  for (const m of p4.matchAll(/^((?:[1-3]\s)?[A-Z][a-z]+(?: of [A-Z][a-z]+)?)\s+(\d+):(\d+):\s*"([^\n"]+)"/gm)) {
    const k = m[1] + '|' + m[2] + '|' + m[3];
    if (!seenV.has(k)) { seenV.add(k); citedRows.push({ book: m[1], chapter: +m[2], verse: +m[3], text: m[4] }); }
  }

  // Helper to instantiate exports from MAP Gate Record (has LAY, ECL, sbApply2024, crwRep, gbEmit2024, etc.)
  const makeGREnv = (partsObj) => {
    const code = buildMapSource(partsObj, 'Gate Record');
    const cut = code.indexOf('const PASS=dlu523RR(');
    const sb = {
      $: n => n === 'Cited Verses' ? { isExecuted: true, all: () => citedRows.map(json => ({ json })) } : { isExecuted: false, all: () => [], first: () => ({ json: {} }) },
      $input: { all: () => [] },
      console
    };
    vm.runInNewContext(partsObj.lines[3498] + '\n' + partsObj.lines[1547] + '\n' + code.slice(0, cut) + '\nthis.__E={LAY,ECL,sbApply2024,crwRep,gbEmit2024,eLayGateCure2024};', sb);
    return sb.__E;
  };
  const grBase = makeGREnv(unBase.parts);
  const grCand = makeGREnv(unMain.parts);

  // ==================== FIX 15.1 ====================
  console.log('\n--- Fix 15.1 (BUG-43666-1: ADVERSE-AC MEETS KJV quote + Non-OA LAY Gate retry) ---');
  const parseAns = r => {
    const s = r.response_line.replace(/^SENDBACK:\s*S\d+\s*\|\|\s*/i, '');
    const p = s.split('||');
    return { ans: 'CHANGE', to: p[0].replace(/^CHANGE TO:\s*/i, '').trim(), why: (p[1] || '').trim() };
  };
  const ctxLive = { rows: citedRows, ow: [], lex: [] };
  const s4Ans = parseAns(elog.find(x => x.id === 60311));
  const s5Ans = parseAns(elog.find(x => x.id === 60312));
  const s2Grok = parseAns(elog.find(x => x.id === 60337));

  const b15_s4 = grBase.LAY.cure({ lay: { kind: 'ADVERSE-AC', trial: false } }, s4Ans, ctxLive, R43666);
  const c15_s4 = grCand.LAY.cure({ lay: { kind: 'ADVERSE-AC', trial: false } }, s4Ans, ctxLive, R43666);
  const b15_s5 = grBase.LAY.cure({ lay: { kind: 'ADVERSE-AC', trial: false } }, s5Ans, ctxLive, R43666);
  const c15_s5 = grCand.LAY.cure({ lay: { kind: 'ADVERSE-AC', trial: false } }, s5Ans, ctxLive, R43666);
  const c15_g2 = grCand.LAY.cure({ lay: { kind: 'ADVERSE-AC', trial: false } }, s2Grok, ctxLive, R43666);
  console.log('15.1a S4 (Matt 1:23):', { base: b15_s4.status, cand: c15_s4.status, why: c15_s4.why });
  console.log('15.1a S5 (Luke 3:23):', { base: b15_s5.status, cand: c15_s5.status, why: c15_s5.why });
  console.log('15.1a Grok S2 (Matt 1:20 w/ [L1]):', { cand: c15_g2.status });

  check('fix15_1a_pos_S4_Matt_1_23', b15_s4.status === 'UNCURED' && c15_s4.status === 'CURED');
  check('fix15_1a_pos_S5_Luke_3_23', b15_s5.status === 'UNCURED' && c15_s5.status === 'CURED');
  check('fix15_1a_pos_Grok_S2_with_L1', c15_g2.status === 'CURED');

  // Negative controls for 15.1a
  const negForged = grCand.LAY.cure(
    { lay: { kind: 'ADVERSE-AC', trial: false } },
    { ans: 'CHANGE', to: 'ANSWER CHECK: Matthew 1:23 -- [CR3] -- MEANS: "A virgin shall be with child." -- ANSWER: "Luke 1:27 applies parthenos to Mary while espoused to Joseph" -- MEETS -- "Behold, a young married woman shall be with child."', why: '' },
    ctxLive, R43666
  );
  const negShortAns = grCand.LAY.cure(
    { lay: { kind: 'ADVERSE-AC', trial: false } },
    { ans: 'CHANGE', to: 'ANSWER CHECK: Luke 3:23 -- [CR3] -- MEANS: "Sonship supposed." -- ANSWER: "short" -- MEETS -- "being (as was supposed) the son of Joseph".', why: '' },
    ctxLive, R43666
  );
  const negAdvMiss = grCand.LAY.cure(
    { lay: { kind: 'ADVERSE-AC', trial: false } },
    { ans: 'CHANGE', to: 'ANSWER CHECK: Luke 3:23 -- [CR3] -- MEANS: "Sonship supposed." -- ANSWER: "supposed" -- MISSES -- "being (as was supposed) the son of Joseph".', why: '' },
    ctxLive, R43666
  );
  check('fix15_1a_neg_forged_kjv_rejected', negForged.status === 'UNCURED', negForged.why);
  check('fix15_1a_neg_short_answer_rejected', negShortAns.status === 'UNCURED', negShortAns.why);
  check('fix15_1a_neg_adverse_misses_without_all4_rejected', negAdvMiss.status === 'UNCURED', negAdvMiss.why);

  // 15.1b VM test: run ACTUAL Send Back Record node for non-OA LAY failure vs NO ANSWER vs Gate cure!
  const runSBRec15 = async (wfObj, ansText, ansErr = null) => {
    const slRaw = wfObj.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const sbrStub = wfObj.nodes.find(n => n.name === 'Send Back Record').parameters.jsCode;
    const rawVerdict = 'ANSWER CHECK: Matthew 1:23 -- [CR3] -- MEANS: "A virgin." -- ANSWER: "fitting" -- FAILS -- "why"';
    const sbItem = {
      seat: 'qwen4max', sid: 'S4', rule: 'E-ANS', item: 'ANSWER CHECK Matthew 1:23 [CR3]',
      flagged_line: rawVerdict, line: rawVerdict, verse: 'Matthew 1:23', round: 'CR3', answer_round: 'CR3',
      lay: { kind: 'ADVERSE-AC', trial: false, label: 'Matthew 1:23 [CR3]' }
    };
    const [out] = await evalCodeNode(sbrStub, {
      $inputItems: ansErr ? [{ error: { message: ansErr } }] : [{ choices: [{ message: { content: ansText } }] }],
      nodes: {
        'Shared Library': { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: slRaw } },
        'Judge Enforcer Record': [{ bodies: [JSON.stringify({ payload: { judge_seat: 'qwen4max', verdict_raw: rawVerdict, drv_uncured: 0 } })] }],
        'Send Back Build': [{ seat: 'qwen4max', api_model: 'qwen/qwen4-max', run_token: 'ODV1-43666', rounds: R43666, items: [sbItem], msg: 'SB prompt' }],
        'Cited Verses': citedRows
      }
    });
    return out.json;
  };
  const nonOaAnswer = 'SENDBACK: S4 || CHANGE TO: ANSWER CHECK: Matthew 1:23 -- [CR3] -- MEANS: "A virgin." -- ANSWER: "Luke 1:27 applies parthenos to Mary" -- MEETS -- "short no kjv quote here" || Luke 1:27';
  const sbrBase = await runSBRec15(baseWf, nonOaAnswer);
  const sbrCand = await runSBRec15(candWf, nonOaAnswer);
  const sbrCandSil = await runSBRec15(candWf, 'I have nothing to say.');
  const sbrBaseBody = JSON.parse(sbrBase.bodies[0]).payload;
  const sbrCandBody = JSON.parse(sbrCand.bodies[0]).payload;
  const sbrCandSilBody = JSON.parse(sbrCandSil.bodies[0]).payload;
  console.log('15.1b SendBackRecord non-OA incomplete:', {
    base_drv: sbrBaseBody.drv_uncured, base_gate: !!sbrBase.sb_items[0].lay_gate,
    cand_drv: sbrCandBody.drv_uncured, cand_gate: !!sbrCand.sb_items[0].lay_gate, oa: sbrCand.sb_items[0].lay_gate && sbrCand.sb_items[0].lay_gate.oa
  });
  check('fix15_1b_base_killed_without_gate', sbrBaseBody.drv_uncured === 1 && !sbrBase.sb_items[0].lay_gate && sbrBase.sendback.lay_counted.length === 1);
  check('fix15_1b_cand_routes_non_oa_to_gate',
    sbrCandBody.drv_uncured === 0 && !!sbrCand.sb_items[0].lay_gate && sbrCand.sb_items[0].lay_gate.oa === false && sbrCand.sendback.lay_counted.length === 0
  );
  check('fix15_1b_neg_silence_still_counted_without_gate',
    sbrCandSilBody.drv_uncured === 1 && sbrCandSil.sendback.silent_counted.length === 1 && !sbrCandSil.sb_items[0].lay_gate
  );

  // Verify gbEmit2024 message accuracy for non-OA vs OA
  const gEmitOA = grCand.gbEmit2024({ items: [] }, 'qwen4max', '', {}, [{ sid: 'S16', lay_gate: { line: 'RESULT: ...', lay: { kind: 'RESULT' }, why: 'no [L1]', oa: true } }]);
  const gEmitNonOA = grCand.gbEmit2024({ items: [] }, 'qwen4max', '', {}, [{ sid: 'S4', lay_gate: { line: 'ANSWER CHECK: ...', lay: { kind: 'ADVERSE-AC' }, why: 'MEETS downgrade lacks counted KJV verse quote', oa: false } }]);
  check('fix15_1b_gbemit_oa_vs_non_oa_wording',
    gEmitOA.items[0].why.includes('Option A') &&
    !gEmitNonOA.items[0].why.includes('kept the same grade and count (Option A)') &&
    gEmitNonOA.items[0].why.includes('counted KJV verse quote')
  );

  // ==================== FIX 15.2 ====================
  console.log('\n--- Fix 15.2 (BUG-43666-2: JE Build MAX_CALLS=25 + structural rule protection) ---');
  const runJEStub = async (wfObj, bodies) => {
    const slRaw = wfObj.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const jeStub = wfObj.nodes.find(n => n.name === 'Judge Enforcer Build').parameters.jsCode;
    return await evalCodeNode(jeStub, {
      $inputItems: [{ bodies }],
      nodes: {
        'Shared Library': { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: slRaw } },
        'Panel Cure Check': [{ bodies }],
        'Init Seats': [{ run_token: 'ODV1-43666-cfpmfh6q', challenger: { engine: 'c' } }],
        'Resolve Seats': [{ enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 8000 } }],
        'Final Output': [{ cr1: R43666.CR1, cr2: R43666.CR2, cr3: R43666.CR3, cr4: R43666.CR4, gr1: R43666.DR1, gr2: R43666.DR2, dr3: R43666.DR3, dr4: R43666.DR4, synthesis: dr.synthesis || '' }]
      }
    });
  };
  const all4Bodies = judgeFiles.map(j => JSON.stringify({ payload: { judge_seat: j.seat, verdict_raw: j.raw } }));
  const jeBase4 = await runJEStub(baseWf, all4Bodies);
  const jeCand4 = await runJEStub(candWf, all4Bodies);
  console.log('15.2 4-judge 43666 JE:', {
    base_calls: jeBase4.length, base_nc: jeBase4[0].json.not_checked.length,
    cand_calls: jeCand4.length, cand_nc: jeCand4[0].json.not_checked.length
  });
  check('fix15_2_pos_4judge_43666_no_strip_12calls', jeBase4.length === 10 && jeCand4.length === 12 && jeCand4[0].json.not_checked.length === 0);

  // Stress test with duplicate heavy collision/premise verdict to exceed 10 calls even after stripping
  const jeStressCode = buildMapSource(unMain.parts, 'Judge Enforcer Build');
  const jeBaseStressCode = buildMapSource(unBase.parts, 'Judge Enforcer Build');
  const testOverflowPacker = (srcCode) => {
    const start = srcCode.indexOf('const CALL_CHARS=');
    const end = srcCode.indexOf('return calls.filter');
    const fakeItems = [];
    for (let i = 1; i <= 14; i++) {
      fakeItems.push({ ids: [{ id: 'K' + i, rule: 'E-COL' }], text: 'ITEM K' + i + ' ' + 'x'.repeat(35000), olt: 'OLT', srt: 'SRT', req: false });
    }
    for (let i = 1; i <= 12; i++) fakeItems.push({ ids: [{ id: 'P' + i, rule: 'E-PREM' }], text: 'ITEM P' + i + ' ' + 'y'.repeat(8000), req: false });
    fakeItems.push({ ids: [{ id: 'R1', rule: 'E-RES' }], text: 'ITEM R1 ' + 'z'.repeat(8000), req: false });
    fakeItems.push({ ids: [{ id: 'S1', rule: 'E-B7' }], text: 'ITEM S1 ' + 'w'.repeat(8000), req: false });
    // Now also overflow >25 calls with 30 K-items
    const hugeItems = [];
    for (let i = 1; i <= 85; i++) hugeItems.push({ ids: [{ id: 'K' + i, rule: 'E-COL' }], text: 'ITEM K' + i + ' ' + 'x'.repeat(14000), req: false });
    hugeItems.push({ ids: [{ id: 'P1', rule: 'E-PREM' }], text: 'ITEM P1 ' + 'y'.repeat(2000), req: false });
    hugeItems.push({ ids: [{ id: 'R1', rule: 'E-RES' }], text: 'ITEM R1 ' + 'z'.repeat(2000), req: false });
    hugeItems.push({ ids: [{ id: 'S1', rule: 'E-B7' }], text: 'ITEM S1 ' + 'w'.repeat(2000), req: false });
    const fn = new Function('items', srcCode.slice(start, end) + '\nreturn {calls,not_checked};');
    return { mid: fn(fakeItems), huge: fn(hugeItems) };
  };
  const ovB = testOverflowPacker(jeBaseStressCode);
  const ovC = testOverflowPacker(jeStressCode);
  console.log('15.2 stress overflow:', {
    mid_base_calls: ovB.mid.calls.length, mid_base_nc: ovB.mid.not_checked,
    mid_cand_calls: ovC.mid.calls.length, mid_cand_nc: ovC.mid.not_checked,
    huge_cand_calls: ovC.huge.calls.length, huge_cand_nc_count: ovC.huge.not_checked.length
  });
  check('fix15_2_pos_14col_12prem_res_b7', ovB.mid.not_checked.includes('P1') && ovB.mid.not_checked.includes('R1') && ovB.mid.not_checked.includes('S1') && ovC.mid.not_checked.length === 0);
  check('fix15_2_structural_protection_beyond_25_calls',
    ovC.huge.not_checked.some(id => /^K\d+$/.test(id)) &&
    !ovC.huge.not_checked.includes('P1') &&
    !ovC.huge.not_checked.includes('R1') &&
    !ovC.huge.not_checked.includes('S1')
  );

  // ==================== FIX 15.3 ====================
  console.log('\n--- Fix 15.3 (BUG-43666-3: Assume Check Record 56-row replay + neg controls) ---');
  const epRows = elog.filter(r => r.rule === 'E-PRESS');
  const acrStubBase = baseWf.nodes.find(n => n.name === 'Assume Check Record').parameters.jsCode;
  const acrStubCand = candWf.nodes.find(n => n.name === 'Assume Check Record').parameters.jsCode;
  const runACR = async (acrCode, customPressRows) => {
    const pressObjs = customPressRows.map(r => {
      const m = r.item.match(/^(DEFENDER|CHALLENGER) PREMISE (\d+) (.+)$/);
      return { side: m[1], n: +m[2], ref: m[3], means: (r.flagged_line.match(/MEANS:\s*(.*)$/i) || [])[1] || '' };
    });
    const fullText = customPressRows.map(r => r.response_line).join('\n');
    const [out] = await evalCodeNode(acrCode, {
      $inputItems: [{ choices: [{ message: { content: fullText } }] }],
      nodes: {
        'Judge Contradiction Record': [{ bodies: [] }],
        'Assume Check Build': [{ acx_skip: false, prem: [], presses: pressObjs, press_vq: vLines, press_lex: lEls, model: 'openai/gpt-6-luna', run_token: 'ODV1-43666' }]
      }
    });
    return out.json.acx.presses;
  };
  const acrResBase = await runACR(acrStubBase, epRows);
  const acrResCand = await runACR(acrStubCand, epRows);
  const baseF = acrResBase.filter(x => x.read === 'FOOTED').length;
  const candF = acrResCand.filter(x => x.read === 'FOOTED').length;
  const flippedIds = epRows.filter((r, i) => acrResBase[i].read !== acrResCand[i].read).map(r => r.id);
  const trueNFKept = epRows.every((r, i) => acrResBase[i].read === 'NOT FOOTED' && !flippedIds.includes(r.id) ? acrResCand[i].read === 'NOT FOOTED' : true);
  console.log('15.3 56-row E-PRESS:', { base_footed: baseF, cand_footed: candF, flippedIds, trueNFKept });
  check('fix15_3_base_matches_live_39_17', baseF === 39 && acrResBase.length === 56);
  check('fix15_3_all_7_false_not_footed_flipped',
    candF === 46 && JSON.stringify(flippedIds) === JSON.stringify([60032, 60041, 60042, 60054, 60059, 60068, 60071]) && trueNFKept
  );

  // Adversarial Negative Controls on Assume Check Record
  const runSingleACR = async (respLine) => {
    const [out] = await evalCodeNode(acrStubCand, {
      $inputItems: [{ choices: [{ message: { content: respLine } }] }],
      nodes: {
        'Judge Contradiction Record': [{ bodies: [] }],
        'Assume Check Build': [{
          acx_skip: false, prem: [],
          presses: [{ side: 'CHALLENGER', n: 1, ref: 'Matthew 1:20', means: 'conceived of Holy Ghost' }],
          press_vq: [
            'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]',
            'The LORD hath sworn [in] truth unto David; he will not turn from it; Of the fruit of thy body will I set upon thy throne.'
          ],
          press_lex: ['G1537: denoting origin (the point whence action or motion proceeds), from, out (of place, time, or cause; literal or figurative; direct or remote)'],
          model: 'openai/gpt-6-luna', run_token: 'ODV1-TEST'
        }]
      }
    });
    return out.json.acx.presses[0];
  };
  const negOrder = await runSingleACR('PRESS-CHECK: CHALLENGER PREMISE 1 -- Matthew 1:20 -- FOOTED -- Matthew 1:20 "Holy Ghost ... Joseph, thou son of David" -- rev');
  const negSplice = await runSingleACR('PRESS-CHECK: CHALLENGER PREMISE 1 -- Matthew 1:20 -- FOOTED -- Matthew 1:20 "Joseph, thou son of David ... fruit of thy body" -- cross');
  const negAcrForged = await runSingleACR('PRESS-CHECK: CHALLENGER PREMISE 1 -- Matthew 1:20 -- FOOTED -- G1537 "denoting origin ... total fabrication here" -- fake');
  const negDotsOnly = await runSingleACR('PRESS-CHECK: CHALLENGER PREMISE 1 -- Matthew 1:20 -- FOOTED -- Matthew 1:20 "... ..." -- empty');
  check('fix15_3_neg_out_of_order_rejected', negOrder.read === 'NOT FOOTED', negOrder.why);
  check('fix15_3_neg_cross_element_splice_rejected', negSplice.read === 'NOT FOOTED', negSplice.why);
  check('fix15_3_neg_forged_gloss_rejected', negAcrForged.read === 'NOT FOOTED', negAcrForged.why);
  check('fix15_3_neg_ellipsis_only_rejected', negDotsOnly.read === 'NOT FOOTED', negDotsOnly.why);

  // ==================== FIX 15.4 ====================
  console.log('\n--- Fix 15.4 (BUG-43666-4: pkgFCW __dropIdx + crwRep apply) ---');
  const applyRp = (env, txt, rp) => {
    let out = txt;
    for (const pair of rp) {
      const r = env.crwRep(out, pair[0], pair[1], false);
      if (r !== null) out = r;
    }
    return out;
  };
  const testGrokRaw = [
    'D4 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- old reason -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L2] gennao (G1080) | [L3] Luke 1:35 "that holy thing" -- DECIDES [L4]: "old" -- FROM: [L1] Matthew 1:20 -- MEETS: [CR3] "ek of the Holy Ghost" -- WHY IT FAILS: [L1] Matthew 1:20.',
    'FORCED: D4 vs C4 -- MEANS [DR2]: "What is begotten is named of the Holy Ghost." -- ANSWER [CR3]: "to establish Joseph as the biological Davidic father" -- FAILS: "to establish Joseph as the biological Davidic father" -- CARRIED BY: "for that which is conceived in her is of the Holy Ghost."',
    'KEYSTONE: D6 -- BROKEN -- D6 vs C4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'RESULT: BROKEN'
  ].join('\n');
  const sbItsGrok = [
    { sid: 'S8', rule: 'E-COL', item: 'COLLISION D4 vs C4', ans: 'CHANGE', to: 'RETRACTED: D4 vs C4', line: testGrokRaw.split('\n')[1] },
    { sid: 'S21', rule: 'E-COL', item: 'D4 vs C4 (collision line for S8)', ans: 'CHANGE', to: 'D4 vs C4 (Matthew 1:20): UNDERDETERMINED -- leaves open -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost".', line: testGrokRaw.split('\n')[0] },
    { sid: 'G2', rule: 'E-GATE', item: 'G2', ans: 'CHANGE', to: 'D4 vs C4 (Matthew 1:20): DEFENDER LINK BROKEN -- new reason -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L2] gennao (G1080) | [L3] Luke 1:35 "that holy thing" -- DECIDES [L4]: "new" -- FROM: [L1] Matthew 1:20 -- MEETS: [CR3] "uses gennao" -- WHY IT FAILS: [L1] Matthew 1:20.', line: testGrokRaw.split('\n')[0] },
    { sid: 'G2F', rule: 'E-GATE', forced_add: true, item: 'FORCED D4 vs C4', ans: 'CHANGE', to: 'FORCED: D4 vs C4 -- MEANS [DR2]: "What is begotten is named of the Holy Ghost." -- ANSWER [CR3]: "uses gennao (G1080) and ek (G1537)" -- FAILS: "uses gennao"', line: 'FORCED: D4 vs C4' }
  ];
  const F0g = { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 2, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 };
  const sbBase = grBase.sbApply2024('grok', testGrokRaw, F0g, sbItsGrok, R43666);
  const sbCand = grCand.sbApply2024('grok', testGrokRaw, F0g, sbItsGrok, R43666);
  const appliedBaseTxt = applyRp(grBase, testGrokRaw, sbBase.rp);
  const appliedCandTxt = applyRp(grCand, testGrokRaw, sbCand.rp);
  const cntForced = s => s.split('\n').filter(l => /^FORCED:\s*D4 vs C4\b/.test(l)).length;
  console.log('15.4 crwRep(rp) FORCED count:', { base_rp_applied: cntForced(appliedBaseTxt), cand_rp_applied: cntForced(appliedCandTxt) });
  check('fix15_4_pos_adjacent_2_to_1', cntForced(appliedBaseTxt) === 2 && cntForced(appliedCandTxt) === 1 && !appliedCandTxt.includes('to establish Joseph'));

  // Non-adjacent o9 case (with another modified line right below o9 to test Loop 3 !map.has(__nxt) fix)
  const testNonAdj = [
    testGrokRaw.split('\n')[0],
    'D5 vs C6 (Luke 2:48): STANDS -- dummy -- GROUND: [L1] Luke 2:48 "thy father"',
    testGrokRaw.split('\n')[1],
    testGrokRaw.split('\n')[2],
    testGrokRaw.split('\n')[3],
    testGrokRaw.split('\n')[4],
    testGrokRaw.split('\n')[5]
  ].join('\n');
  const sbItsNonAdj = sbItsGrok.concat([{ sid: 'S12', rule: 'E-HOLD', ans: 'CHANGE', line: 'D5 vs C6 (Luke 2:48): STANDS -- dummy -- GROUND: [L1] Luke 2:48 "thy father"', to: 'D5 vs C6 (Luke 2:48): CHALLENGER LINK BROKEN -- new -- POINT: P5 -- GROUND: [L1] Luke 2:48 "thy father"' }]);
  const sbCandNA = grCand.sbApply2024('grok', testNonAdj, F0g, sbItsNonAdj, R43666);
  const appCandNA = applyRp(grCand, testNonAdj, sbCandNA.rp);
  check('fix15_4_pos_nonadjacent_loop3_safe', cntForced(appCandNA) === 1 && appCandNA.includes('CHALLENGER LINK BROKEN') && !appCandNA.includes('to establish Joseph'));

  // Negative Control: S8 retracting WITHOUT replacement G2F while D4 vs C4 stays BROKEN -> keeps old FORCED line & emits NOT APPLIED!
  const sbNoG2F = grCand.sbApply2024('grok', testGrokRaw, F0g, [sbItsGrok[0]], R43666);
  const appNoG2F = applyRp(grCand, testGrokRaw, sbNoG2F.rp);
  check('fix15_4_neg_no_replacement_keeps_forced_line',
    cntForced(appNoG2F) === 1 && sbNoG2F.items.some(x => x.sid === 'S8' && x.kind === 'NOT APPLIED')
  );

  // ==================== FIX 15.5 ====================
  console.log('\n--- Fix 15.5 (BUG-43666-5: B7 premises? plural across LIB[707,2501,3180]) ---');
  const testB7 = (partsObj, rawTxt) => {
    const amsCode = buildMapSource(partsObj, 'Extract Independent Verdict');
    const cut = amsCode.indexOf('\nconst knNarrow=');
    const sb = {
      $: () => ({ isExecuted: true, first: () => ({ json: { ok: true, choices: [{ message: { content: '' } }], verdictBody: { messages: [] }, cr1: '', cr2: '', cr3: '', cr4: '', gr1: '', gr2: '', dr3: '', dr4: '', l2_data: {} } }), all: () => [] }),
      $input: { first: () => ({ json: {} }), all: () => [{ json: {} }] },
      console
    };
    vm.runInNewContext(amsCode.slice(0, cut) + '\nthis.selfLines421=selfLines421;', sb);
    return sb.selfLines421(rawTxt);
  };
  const b7CountsBase = Object.fromEntries(judgeFiles.map(j => [j.file, testB7(unBase.parts, j.raw).length]));
  const b7CountsCand = Object.fromEntries(judgeFiles.map(j => [j.file, testB7(unMain.parts, j.raw).length]));
  console.log('15.5 selfLines421 B7 counts:', { base: b7CountsBase, cand: b7CountsCand });
  check('fix15_5_pos_qwen4max_12_to_4_no_regressions',
    b7CountsBase['removed_0_qwen4max.md'] === 12 &&
    b7CountsCand['removed_0_qwen4max.md'] === 4 &&
    b7CountsCand['1308_sol62.md'] === b7CountsBase['1308_sol62.md'] &&
    b7CountsCand['1309_grok.md'] === b7CountsBase['1309_grok.md'] &&
    b7CountsCand['1310_sol.md'] === b7CountsBase['1310_sol.md']
  );

  // Test LIB[2501] (psCure / Send Back Record) with plural "Premises 1-2: SPARED" and singular/plural UNEXHIBITED
  const psCheck = (partsObj, toLine, n) => {
    const sbrC = buildMapSource(partsObj, 'Send Back Record');
    const cIdx = sbrC.indexOf("const PASS=$('Judge Enforcer Record')");
    const sb = { $: () => ({ isExecuted: false, all: () => [], first: () => ({ json: {} }) }), console };
    // Extract psCure / LIB[2491..2508]
    const snippet = partsObj.lines.slice(2491, 2508).join('\n');
    // Call check on the still=... expression directly using Send Back Record's regex!
    const mLine = partsObj.lines[2501];
    const fn = new Function('h2', 'p', `return (${mLine.match(/=(h\[2\][\s\S]+);$/)[1].replace('h[2]', 'h2')});`);
    return fn(toLine.replace(/^[^:]+:/, ''), { n });
  };
  check('fix15_5_lib2501_plural_premises_caught_and_spared_cleared',
    psCheck(unBase.parts, 'CONCEDED LINKS: 1 -- Premises 3: UNEXHIBITED', 3) === false &&
    psCheck(unMain.parts, 'CONCEDED LINKS: 1 -- Premises 3: UNEXHIBITED', 3) === true &&
    psCheck(unMain.parts, 'CONCEDED LINKS: 1 -- Premises 1-2: SPARED -- Premises 3: SPARED', 3) === false
  );
  const b7Refs = (jeCalls, seat) => {
    const hit = jeCalls.flatMap(c => c.json.ids || []).find(x => x.rule === 'E-B7' && x.seat === seat);
    return hit && hit.b7 && Array.isArray(hit.b7.refs) ? hit.b7.refs.length : 0;
  };
  const jeB7BaseQwen = b7Refs(jeBase4, 'qwen4max');
  const jeB7CandQwen = b7Refs(jeCand4, 'qwen4max');
  console.log('15.5 LIB[3180] JE Build qwen4max E-B7 refs:', { base: jeB7BaseQwen, cand: jeB7CandQwen });
  check('fix15_5_lib3180_je_build_b7_12_to_4', jeB7BaseQwen === 12 && jeB7CandQwen === 4);

  // ==================== FIX 15.6 ====================
  console.log('\n--- Fix 15.6 (BUG-43666-6: PTS506 JSON unwrap on 4 seats + neg controls) ---');
  const PTS_B = new Function(unBase.parts.lines[3558] + '\nreturn PTS506;')();
  const PTS_C = new Function(unMain.parts.lines[3558] + '\nreturn PTS506;')();
  // Replicate LIB[2913] call pattern in base vs cand
  const baseCaller = raw => PTS_B.faults(String(raw || '').replace(/\\n/g, '\n').replace(/\\"/g, '"'));
  const candCaller = raw => PTS_C.faults(String(raw || ''));
  const candPreBroken = raw => PTS_C.faults(String(raw || '').replace(/\\n/g, '\n').replace(/\\"/g, '"'));
  const bPts = Object.fromEntries(judgeFiles.map(j => [j.file, baseCaller(j.raw).length]));
  const cPts = Object.fromEntries(judgeFiles.map(j => [j.file, candCaller(j.raw).length]));
  const cPtsPreBroken = Object.fromEntries(judgeFiles.map(j => [j.file, candPreBroken(j.raw).length]));
  console.log('15.6 PTS506 fault counts (final 4 files):', { base: bPts, cand_raw: cPts, cand_prebroken: cPtsPreBroken });
  check('fix15_6_pos_all_4_final_files_0_faults',
    Object.values(bPts).every(n => n === 1) &&
    Object.values(cPts).every(n => n === 0) &&
    Object.values(cPtsPreBroken).every(n => n === 0)
  );
  // Negative controls inside JSON
  const negMissingSection = JSON.stringify({ verdict_tag: 'HELD', reasoning: 'D1 vs C1 STANDS -- POINT: P1\nRESULT: HELD' }) + '\n[AUDIT: x]';
  const negUnusedPoint = JSON.stringify({ verdict_tag: 'HELD', reasoning: 'POINTS AT ISSUE\nP1: D1 vs C1 -- DEFENDER: "abc" ([L1] Gen 1:1) -- CHALLENGER: "def" ([L1] Gen 1:2) -- AT ISSUE: "whether"\nP2: D2 vs C2 -- DEFENDER: "ghi" ([L1] Gen 1:3) -- CHALLENGER: "jkl" ([L1] Gen 1:4) -- AT ISSUE: "unused"\nCOLLISION POINTS\nD1 vs C1 (Gen 1:1): STANDS -- ok -- POINT: P1\nRESULT: HELD' });
  check('fix15_6_neg_missing_section_caught', candCaller(negMissingSection).length === 1 && candCaller(negMissingSection)[0].item === 'POINTS AT ISSUE');
  check('fix15_6_neg_unused_point_caught', candCaller(negUnusedPoint).length === 1 && candCaller(negUnusedPoint)[0].item === 'POINT P2');

  // ==================== FIX 15.7 ====================
  console.log('\n--- Fix 15.7 (a: K-SU disambig; b: pkgCPD 2000 cap; c: OpenAI direct $5.821034) ---');
  const q60073 = elog.find(x => x.id === 60073);
  const itemsKSU = [
    { rule: 'K-SU', side: 'JUDGE', link: 'SENTENCE D4 vs C4', pair: 'D4 vs C4', ref: 'Matthew 1:22-23', oref: ['Matthew 1:22', 'Matthew 1:22-23'], otext: ['Now all this was done'], line: '[Matthew 1:23] completes a sentence that begins in Matthew 1:22.' },
    { rule: 'K-SU', side: 'JUDGE', link: 'SENTENCE D4 vs C4', pair: 'D4 vs C4', ref: 'Acts 10:37-38', oref: ['Acts 10:37', 'Acts 10:37-38'], otext: ['That word, [I say], ye know'], line: '[Acts 10:38] is read apart from its sentence, which begins in Acts 10:37.' }
  ];
  const runACN = (partsObj, its, replyTxt) => {
    const code = buildMapSource(partsObj, 'Alternate Cure Normalize');
    const fumEnd = code.indexOf('return J;}');
    const afStart = code.indexOf('\nfunction __af330');
    const sb = { $: () => ({ isExecuted: false, all: () => [], first: () => ({ json: {} }) }), console };
    vm.runInNewContext(partsObj.lines[3498] + '\n' + code.slice(0, fumEnd + 10) + '\n' + code.slice(afStart) + '\nthis.cureVerdicts=cureVerdicts;', sb);
    return sb.cureVerdicts(its, { ok: true, text: replyTxt }, {}, R43666);
  };
  const cvBase = runACN(unBase.parts, itemsKSU, q60073.full_reply);
  const cvCand = runACN(unMain.parts, itemsKSU, q60073.full_reply);
  check('fix15_7a_pos_ksu_60079_60080_disambiguated',
    cvBase[0].judge_statement === cvBase[1].judge_statement &&
    cvBase[0].response === cvBase[1].response &&
    cvCand[0].judge_statement.includes('Matthew 1:22-23') &&
    cvCand[1].judge_statement.includes('Acts 10:37-38') &&
    cvCand[0].response.includes('Matthew 1:22') &&
    cvCand[1].response.includes('Acts 10:37')
  );
  // Negative / backward-compat control: single K-SU without verse label in reply still matches!
  const cvSingle = runACN(unMain.parts, [itemsKSU[0]], 'STATEMENT: K-SU SENTENCE D4 vs C4 | restated sentence.\nRESPONSE: K-SU SENTENCE D4 vs C4 | graded on Matthew 1:22-23.');
  check('fix15_7a_fallback_single_ksu_no_parens',
    cvSingle[0].judge_statement === 'restated sentence.' && cvSingle[0].response.includes('Matthew 1:22-23')
  );

  // 15.7b pkgCPD slice cap check
  const runCPD = (partsObj) => {
    const code = buildMapSource(partsObj, 'Alternate Merge CPD');
    const sb = { $: () => ({ isExecuted: false, all: () => [], first: () => ({ json: {} }) }), console };
    vm.runInNewContext(code + '\nthis.fn=cpdSync;', sb);
    return sb.fn;
  };
  const cpdBaseFn = runCPD(unBase.parts);
  const cpdCandFn = runCPD(unMain.parts);
  const sampleRawJ = JSON.stringify({ verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 3, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 0, counted_premises_defender: [1, 2], counted_premises_challenger: [], reasoning: 'CONCEDED LINKS: 3 -- Premise 1: COUNTED, Premise 2: COUNTED, Premise 3: COUNTED (' + 'z'.repeat(450) + ')\nRESULT: BROKEN' });
  const cpdB = cpdBaseFn(sampleRawJ, { conceded_links: 2, challenger_conceded_links: 0 }, 'sol62');
  const cpdC = cpdCandFn(sampleRawJ, { conceded_links: 2, challenger_conceded_links: 0 }, 'sol62');
  const fromLenB = (cpdB.mark.match(/FROM: (.*?); record-only/) || ['', ''])[1].length;
  const fromLenC = (cpdC.mark.match(/FROM: (.*?); record-only/) || ['', ''])[1].length;
  console.log('15.7b pkgCPD FROM len:', { base_len: fromLenB, cand_len: fromLenC });
  check('fix15_7b_pkgcpd_preserves_past_240', fromLenB === 240 && fromLenC > 450);

  // 15.7c OpenAI direct __CU accounting on actual Run 43666 call_costs (56 calls -> exact $5.821034)
  const runTokensNode = async (wfObj, callsInput) => {
    const slRaw = wfObj.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const ptStub = wfObj.nodes.find(n => n.name === 'Panel Tokens').parameters.jsCode;
    const nodesMock = {
      'Shared Library': { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: slRaw } },
      'Init Seats': [{ run_token: 'ODV1-43666-cfpmfh6q' }],
      'Build Save Body': [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }],
      'Panel Build': [{ judges: [] }],
      'Panel Payloads': [{ summary: [] }]
    };
    for (const c of callsInput) {
      nodesMock[c.node] = [{ id: c.id, model: c.model, usage: c.usage }];
    }
    const [res] = await evalCodeNode(ptStub, { $inputItems: [{}], nodes: nodesMock });
    return res.json;
  };
  const RATES = {
    'gpt-6-luna': { i: 0.10, cr: 0.005, w5: 0.10, o: 0.50 },
    'gpt-6.1-sol': { i: 2.00, cr: 0.10, w5: 2.00, o: 10.00 },
    'gpt-6.2-sol': { i: 2.00, cr: 0.10, w5: 2.00, o: 10.00 },
    'gpt-6.1-terra': { i: 1.00, cr: 0.05, w5: 1.00, o: 5.00 }
  };
  const synthetic43666Calls = dr.call_costs.map((c, idx) => {
    const isOaDirect = c.f === 'other' && /^gpt-6/.test(String(c.m || ''));
    const isOr = c.f === 'openrouter';
    const usage = {
      prompt_tokens: (c.i || 0) + (c.cr || 0) + (c.ov ? 0 : (c.w5 || 0)),
      completion_tokens: c.o || 0,
      prompt_tokens_details: {
        cached_tokens: c.cr || 0,
        cache_write_tokens: c.w5 || 0
      },
      ...(isOr ? { cost: c.b } : {})
    };
    return { node: 'Judge Enforcer Call openrouter', id: 'c_' + idx, model: c.m, usage, orig: c, isOaDirect };
  });
  // Group separately by passing unique mock calls with __CU test directly and Panel Tokens + Salvage Tokens test
  const cuExtract = (partsObj, n, k, j) => {
    const code = buildMapSource(partsObj, 'Panel Tokens');
    const sb = { $: () => ({ isExecuted: false, all: () => [], first: () => ({ json: {} }) }), console };
    vm.runInNewContext('const __N=x=>Number(x)||0;\n' + partsObj.lines.slice(3872, 3879).join('\n') + '\nthis.__CU=__CU;', sb);
    return sb.__CU(n, k, j);
  };
  let usdOld = 0, usdNew = 0, oaFixedCount = 0;
  for (const c of dr.call_costs) {
    const isOa = c.f === 'other' && /^gpt-6/.test(String(c.m || ''));
    const usage = c.f === 'gemini' ? undefined : c.f === 'anthropic'
      ? { input_tokens: c.i || 0, cache_creation_input_tokens: c.w5 || 0, cache_read_input_tokens: c.cr || 0, output_tokens: c.o || 0 }
      : {
          prompt_tokens: (c.i || 0) + (c.cr || 0) + (c.ov ? 0 : (c.w5 || 0)),
          completion_tokens: c.o || 0,
          prompt_tokens_details: { cached_tokens: c.cr || 0, cache_write_tokens: c.w5 || 0 },
          ...(c.f === 'openrouter' ? { cost: c.b } : {})
        };
    const body = c.f === 'gemini'
      ? { model: c.m, usageMetadata: { cachedContentTokenCount: c.cr || 0, promptTokenCount: (c.i || 0) + (c.cr || 0), candidatesTokenCount: c.o || 0, thoughtsTokenCount: 0 } }
      : { model: c.m, usage };
    const eB = cuExtract(unBase.parts, c.n, c.k, body);
    const eC = cuExtract(unMain.parts, c.n, c.k, body);
    const rate = RATES[c.m];
    const calcUsd = (e) => {
      if (e.b != null) return e.b;
      if (rate) return ((e.i || 0) * rate.i + (e.cr || 0) * rate.cr + (e.w5 || 0) * rate.w5 + (e.o || 0) * rate.o) / 1e6;
      return 0;
    };
    usdOld += calcUsd(eB);
    usdNew += calcUsd(eC);
    if (isOa) {
      check(`fix15_7c_oa_row_${c.n}_${c.k}`, eC.f === 'openai' && eC.w5 === 0 && eC.i === (c.i || 0) + (c.w5 || 0));
      oaFixedCount++;
    } else {
      check(`fix15_7c_non_oa_unchanged_${c.n}_${c.k}`, JSON.stringify(eB) === JSON.stringify(eC));
    }
  }
  console.log('15.7c 56-call __CU parity:', { oaFixedCount, usdOld: +usdOld.toFixed(6), usdNew: +usdNew.toFixed(6), diff: Math.abs(usdOld - usdNew) });
  check('fix15_7c_exact_37_openai_rows_usd_parity', oaFixedCount === 37 && Math.abs(usdOld - usdNew) < 1e-12);

  // Also run Panel Tokens AND Salvage Tokens end-to-end in evalCodeNode
  const ptOut = await runTokensNode(candWf, [
    { node: 'Judge Enforcer Call openrouter', id: 'oa-direct-1', model: 'gpt-6-luna', usage: { prompt_tokens: 1000, completion_tokens: 200, prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 597 } } },
    { node: 'Panel Judge 1 openrouter', id: 'or-1', model: 'openai/gpt-6-luna', usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.001, prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 100 } } }
  ]);
  const stCode = candWf.nodes.find(n => n.name === 'Salvage Tokens').parameters.jsCode;
  const [stOut] = await evalCodeNode(stCode, {
    $inputItems: [{}],
    nodes: {
      'Shared Library': { isExecuted: true, all: () => [], first: () => ({ json: {} }), params: { jsCode: candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode } },
      'Init Seats': [{ run_token: 'ODV1-43666-cfpmfh6q' }],
      'Build Save Body': [{ saveBody: { input_tokens: 0, output_tokens: 0, cache_write_tokens: 0, cache_read_tokens: 0 } }],
      'Panel Build': [{ judges: [] }],
      'Panel Payloads': [{ summary: [] }],
      'Judge Enforcer Call openrouter': [{ id: 'oa-direct-1', model: 'gpt-6-luna', usage: { prompt_tokens: 1000, completion_tokens: 200, prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 597 } } }]
    }
  });
  check('fix15_7c_panel_tokens_and_salvage_tokens_vm',
    ptOut.calls.some(x => x.n === 'Judge Enforcer Call openrouter' && x.m === 'gpt-6-luna' && x.f === 'openai' && x.w5 === 0 && x.i === 600) &&
    ptOut.calls.some(x => x.n === 'Panel Judge 1 openrouter' && x.m === 'openai/gpt-6-luna' && x.f === 'openrouter' && x.w5 === 100 && x.i === 500 && x.b === 0.001) &&
    stOut.json.calls.some(x => x.n === 'Judge Enforcer Call openrouter' && x.m === 'gpt-6-luna' && x.f === 'openai' && x.w5 === 0 && x.i === 600)
  );
}

async function main() {
  try {
    const ctx = runStaticAudit();
    await runReplayAndControls(ctx);
  } catch (e) {
    failed++;
    failures.push('UNCAUGHT: ' + (e.stack || e.message));
  }
  console.log(`\n=== VERIFY_REV15 SUMMARY: ${passed} passed, ${failed} failed ===`);
  if (failures.length) {
    console.error('FAILURES:\n' + failures.join('\n'));
    process.exit(1);
  }
}

main();
