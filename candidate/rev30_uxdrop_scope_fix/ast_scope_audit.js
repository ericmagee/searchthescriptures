#!/usr/bin/env node
'use strict';
/**
 * Complete ES2022 JS Tokenizer + Recursive-Descent Parser + Lexical Scope Auditor.
 * Audits Shared Library MAP entries and workflow Code nodes for:
 *   1. OUT_OF_SCOPE_LEXICAL: identifier reference not bound in active scope chain,
 *      where a block-scoped binding (`const`/`let`/`class`/param/catch/block-fn) with
 *      the same name exists elsewhere inside the same enclosing function (or sibling block).
 *   2. UNDECLARED_IDENT: non-global identifier reference with no binding in any enclosing scope
 *      (split into unguarded vs guarded-by-try vs safe `typeof id`).
 *   3. SAME_BLOCK_TDZ: eager (non-closure) reference to a `const`/`let`/`class` before its declarator
 *      in the same lexical block.
 *
 * Strictly read-only audit tool; can also be required as a library module.
 */

const KEYWORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false',
  'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new',
  'null', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try',
  'typeof', 'var', 'void', 'while', 'with', 'yield',
]);

// Tokens after which '/' starts a RegExp literal rather than division
const REGEX_AFTER_PUNCT = new Set([
  '(', '[', '{', ',', ';', ':', '?', '~', '!', '=>',
  '=', '+=', '-=', '*=', '/=', '%=', '**=', '<<=', '>>=', '>>>=', '&=', '|=', '^=', '&&=', '||=', '??=',
  '+', '-', '*', '/', '%', '**', '<', '<=', '>', '>=', '==', '!=', '===', '!==',
  '&', '|', '^', '&&', '||', '??', '<<', '>>', '>>>',
]);
const REGEX_AFTER_KW = new Set([
  'return', 'throw', 'case', 'default', 'delete', 'void', 'typeof', 'await', 'yield',
  'new', 'in', 'instanceof', 'of', 'else', 'do', 'export',
]);
const CTRL_HEADER_KWS = new Set(['if', 'while', 'for', 'with']);

function isIdStart(ch) {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36) return true;
  if (ch === '\\') return true;
  return c >= 128 && /\p{ID_Start}/u.test(ch);
}
function isIdPart(ch) {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95 || c === 36) return true;
  if (ch === '\\') return true;
  return c >= 128 && /[\p{ID_Continue}\u200c\u200d]/u.test(ch);
}

function tokenize(src) {
  const tokens = [];
  const len = src.length;
  let i = 0;
  let line = 1;
  let col = 1;
  let sawNewline = false;
  // Track open '(' and '{' contexts:
  // parenStack holds { isCtrlHeader: bool }
  // braceStack holds { inTemplate: bool }
  const parenStack = [];
  const braceStack = [];

  function advance(n = 1) {
    for (let k = 0; k < n; k++) {
      if (src[i] === '\n') { line++; col = 1; sawNewline = true; }
      else { col++; }
      i++;
    }
  }

  function prevExpectsExpr() {
    if (!tokens.length) return true;
    const pt = tokens[tokens.length - 1];
    if (pt.type === 'punct') {
      if (pt.value === ')') return !!pt._closesCtrlHeader;
      return REGEX_AFTER_PUNCT.has(pt.value);
    }
    if (pt.type === 'kw') return REGEX_AFTER_KW.has(pt.value);
    if (pt.type === 'template_head' || pt.type === 'template_middle') return true;
    return false;
  }

  function pushTok(type, value, startLine, startCol, extra) {
    const t = { type, value, line: startLine, col: startCol, nl: sawNewline };
    if (extra) Object.assign(t, extra);
    tokens.push(t);
    sawNewline = false;
    return t;
  }

  function scanTemplatePiece(isHead, startLine, startCol) {
    let val = '';
    while (i < len) {
      const ch = src[i];
      if (ch === '`') {
        advance(1);
        pushTok(isHead ? 'template_no_sub' : 'template_tail', val, startLine, startCol);
        return;
      }
      if (ch === '$' && src[i + 1] === '{') {
        advance(2);
        pushTok(isHead ? 'template_head' : 'template_middle', val, startLine, startCol);
        braceStack.push({ inTemplate: true });
        return;
      }
      if (ch === '\\') {
        val += ch;
        advance(1);
        if (i < len) { val += src[i]; advance(1); }
        continue;
      }
      val += ch;
      advance(1);
    }
    throw new Error(`Unterminated template literal at ${startLine}:${startCol}`);
  }

  while (i < len) {
    const ch = src[i];
    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\v' || ch === '\f' || ch === '\r' || ch === '\n' || ch === '\u00a0' || ch === '\ufeff') {
      advance(1);
      continue;
    }
    // Single-line comment or hashbang
    if ((ch === '/' && src[i + 1] === '/') || (i === 0 && ch === '#' && src[1] === '!')) {
      while (i < len && src[i] !== '\n' && src[i] !== '\r') advance(1);
      continue;
    }
    // Multi-line comment
    if (ch === '/' && src[i + 1] === '*') {
      const sl = line, sc = col;
      advance(2);
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) advance(1);
      if (i >= len) throw new Error(`Unterminated comment at ${sl}:${sc}`);
      advance(2);
      continue;
    }

    const startLine = line, startCol = col;

    // Template literal start
    if (ch === '`') {
      advance(1);
      scanTemplatePiece(true, startLine, startCol);
      continue;
    }

    // String literals
    if (ch === '\'' || ch === '"') {
      const q = ch;
      let val = '';
      advance(1);
      while (i < len && src[i] !== q) {
        if (src[i] === '\\') {
          val += src[i];
          advance(1);
          if (i < len) {
            if (src[i] === '\r' && src[i + 1] === '\n') { val += '\r\n'; advance(2); }
            else { val += src[i]; advance(1); }
          }
        } else {
          val += src[i];
          advance(1);
        }
      }
      if (i >= len) throw new Error(`Unterminated string literal at ${startLine}:${startCol}`);
      advance(1);
      pushTok('string', val, startLine, startCol);
      continue;
    }

    // RegExp literal vs '/' or '/='
    if (ch === '/' && prevExpectsExpr()) {
      let pat = '/';
      advance(1);
      let inClass = false;
      while (i < len) {
        const c = src[i];
        if (c === '\\') {
          pat += c; advance(1);
          if (i < len) { pat += src[i]; advance(1); }
          continue;
        }
        if (c === '[' && !inClass) { inClass = true; pat += c; advance(1); continue; }
        if (c === ']' && inClass) { inClass = false; pat += c; advance(1); continue; }
        if (c === '/' && !inClass) { pat += c; advance(1); break; }
        if (c === '\n' || c === '\r') throw new Error(`Unterminated regex at ${startLine}:${startCol}`);
        pat += c; advance(1);
      }
      while (i < len && /[a-zA-Z]/.test(src[i])) { pat += src[i]; advance(1); }
      pushTok('regex', pat, startLine, startCol);
      continue;
    }

    // Numbers (including .123)
    if ((ch >= '0' && ch <= '9') || (ch === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
      let num = '';
      if (ch === '0' && (src[i + 1] === 'x' || src[i + 1] === 'X' || src[i + 1] === 'b' || src[i + 1] === 'B' || src[i + 1] === 'o' || src[i + 1] === 'O')) {
        num += ch + src[i + 1]; advance(2);
        while (i < len && /[0-9a-fA-F_]/.test(src[i])) { num += src[i]; advance(1); }
        if (src[i] === 'n') { num += 'n'; advance(1); }
      } else {
        while (i < len && /[0-9_]/.test(src[i])) { num += src[i]; advance(1); }
        if (src[i] === '.') {
          num += '.'; advance(1);
          while (i < len && /[0-9_]/.test(src[i])) { num += src[i]; advance(1); }
        }
        if (src[i] === 'e' || src[i] === 'E') {
          num += src[i]; advance(1);
          if (src[i] === '+' || src[i] === '-') { num += src[i]; advance(1); }
          while (i < len && /[0-9_]/.test(src[i])) { num += src[i]; advance(1); }
        }
        if (src[i] === 'n') { num += 'n'; advance(1); }
      }
      pushTok('number', num, startLine, startCol);
      continue;
    }

    // Private identifiers #foo
    if (ch === '#') {
      let id = '#'; advance(1);
      while (i < len && isIdPart(src[i])) { id += src[i]; advance(1); }
      pushTok('private_id', id, startLine, startCol);
      continue;
    }

    // Identifiers and keywords
    if (isIdStart(ch)) {
      let id = '';
      while (i < len && isIdPart(src[i])) {
        if (src[i] === '\\' && src[i + 1] === 'u') {
          id += src[i] + src[i + 1]; advance(2);
          if (src[i] === '{') {
            while (i < len && src[i] !== '}') { id += src[i]; advance(1); }
            if (src[i] === '}') { id += '}'; advance(1); }
          } else {
            for (let k = 0; k < 4 && i < len; k++) { id += src[i]; advance(1); }
          }
        } else {
          id += src[i]; advance(1);
        }
      }
      const prev = tokens.length ? tokens[tokens.length - 1] : null;
      const isProp = prev && prev.type === 'punct' && (prev.value === '.' || prev.value === '?.');
      if (!isProp && KEYWORDS.has(id)) pushTok('kw', id, startLine, startCol);
      else pushTok('id', id, startLine, startCol);
      continue;
    }

    // Brace tracking for template interpolation exit
    if (ch === '{') {
      advance(1);
      braceStack.push({ inTemplate: false });
      pushTok('punct', '{', startLine, startCol);
      continue;
    }
    if (ch === '}') {
      advance(1);
      const top = braceStack.pop();
      if (top && top.inTemplate) {
        // Closes `${` and continues scanning template literal
        scanTemplatePiece(false, startLine, startCol);
      } else {
        pushTok('punct', '}', startLine, startCol);
      }
      continue;
    }

    // Paren tracking for `if/while/for/with (...) /regex/`
    if (ch === '(') {
      advance(1);
      const pt = tokens.length ? tokens[tokens.length - 1] : null;
      const isCtrl = !!(pt && pt.type === 'kw' && CTRL_HEADER_KWS.has(pt.value));
      parenStack.push({ isCtrlHeader: isCtrl });
      pushTok('punct', '(', startLine, startCol);
      continue;
    }
    if (ch === ')') {
      advance(1);
      const pTop = parenStack.pop();
      pushTok('punct', ')', startLine, startCol, { _closesCtrlHeader: !!(pTop && pTop.isCtrlHeader) });
      continue;
    }

    // Multi-char punctuators (longest match)
    const s4 = src.slice(i, i + 4);
    if (s4 === '>>>=') { advance(4); pushTok('punct', s4, startLine, startCol); continue; }
    const s3 = src.slice(i, i + 3);
    if (s3 === '===' || s3 === '!==' || s3 === '>>>' || s3 === '<<=' || s3 === '>>=' ||
        s3 === '**=' || s3 === '&&=' || s3 === '||=' || s3 === '??=' || s3 === '...') {
      advance(3); pushTok('punct', s3, startLine, startCol); continue;
    }
    const s2 = src.slice(i, i + 2);
    if (s2 === '?.' && !(src[i + 2] >= '0' && src[i + 2] <= '9')) {
      advance(2); pushTok('punct', '?.', startLine, startCol); continue;
    }
    if (s2 === '=>' || s2 === '++' || s2 === '--' || s2 === '**' || s2 === '<<' || s2 === '>>' ||
        s2 === '<=' || s2 === '>=' || s2 === '==' || s2 === '!=' || s2 === '&&' || s2 === '||' ||
        s2 === '??' || s2 === '+=' || s2 === '-=' || s2 === '*=' || s2 === '/=' || s2 === '%=' ||
        s2 === '&=' || s2 === '|=' || s2 === '^=') {
      advance(2); pushTok('punct', s2, startLine, startCol); continue;
    }

    // Single-char punctuators
    if ('[]().,;:?~+-*/%<>&|^!'.includes(ch) || ch === '=') {
      advance(1); pushTok('punct', ch, startLine, startCol); continue;
    }

    throw new Error(`Unexpected character ${JSON.stringify(ch)} at ${startLine}:${startCol}`);
  }
  pushTok('eof', '<EOF>', line, col);
  return tokens;
}

const RUNTIME_GLOBALS = new Set([
  // Standard ES built-ins & Node globals
  'Object', 'Function', 'Boolean', 'Symbol', 'Error', 'AggregateError', 'EvalError',
  'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError',
  'Number', 'BigInt', 'Math', 'Date', 'String', 'RegExp', 'Array',
  'Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array',
  'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array',
  'Map', 'Set', 'WeakMap', 'WeakSet', 'ArrayBuffer', 'SharedArrayBuffer', 'DataView', 'Atomics',
  'JSON', 'Promise', 'Reflect', 'Proxy', 'Intl',
  'isNaN', 'isFinite', 'parseFloat', 'parseInt', 'decodeURI', 'decodeURIComponent',
  'encodeURI', 'encodeURIComponent', 'escape', 'unescape', 'eval',
  'undefined', 'NaN', 'Infinity', 'globalThis',
  'console', 'Buffer', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder',
  'AbortController', 'AbortSignal', 'fetch', 'Headers', 'Request', 'Response',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
  'queueMicrotask', 'structuredClone', 'crypto', 'process', 'require', 'module', 'exports', '__dirname', '__filename',
  // Special runtime/keyword-like identifiers in function scope
  'arguments', 'async', 'of', 'from', 'as', 'get', 'set', 'static', 'let', 'yield', 'target', 'meta',
  // n8n Code-node runtime globals
  '$', '$input', '$json', '$execution', '$runIndex', '$itemIndex', '$items', '$item', '$node',
  '$workflow', '$vars', '$env', '$now', '$today', '$prevNode', '$position', '$mode',
  '$parameter', '$rawParameter', '$getWorkflowStaticData', '$jmespath', '$evaluateExpression',
  'items',
]);

function analyzeScope(src, opts = {}) {
  const tokens = tokenize(src);
  let pos = 0;
  let fnSeq = 0;

  const topParams = opts.params || ['$', '$input'];
  const rootFnScope = {
    id: ++fnSeq,
    kind: 'function',
    parent: null,
    fnScope: null,
    depth: 0,
    tryDepth: 0,
    bindings: new Map(), // name -> { kind, declOrder, initialized, line, col, fnId, blockId }
    lexicalDeclsInFn: new Map(), // name -> [{ kind, line, col, blockId }]
    orderCounter: 0,
  };
  rootFnScope.fnScope = rootFnScope;
  for (const p of topParams) {
    rootFnScope.bindings.set(p, { kind: 'param', initialized: true, line: 0, col: 0, fnId: rootFnScope.id, blockId: rootFnScope.id });
  }

  let currentScope = rootFnScope;
  let currentTryDepth = 0;
  let currentDeferDepth = 0; // non-0 inside nested function/arrow body or class method body
  let parseSteps = 0;
  const MAX_PARSE_STEPS = Math.max(10000, tokens.length * 40);
  const findings = [];
  const allRefs = [];
  let maxDepth = 0;

  function peek(off = 0) { return tokens[Math.min(pos + off, tokens.length - 1)]; }
  function at(type, val) {
    const t = peek();
    return t.type === type && (val === undefined || t.value === val);
  }
  function eat(type, val) {
    const t = peek();
    if (t.type !== type || (val !== undefined && t.value !== val)) {
      throw new Error(`Expected ${type}${val ? ' ' + val : ''} got ${t.type} ${JSON.stringify(t.value)} at ${t.line}:${t.col}`);
    }
    pos++;
    return t;
  }
  function tryEat(type, val) {
    if (at(type, val)) { pos++; return tokens[pos - 1]; }
    return null;
  }
  function canAutoSemi() {
    const t = peek();
    return t.nl || t.type === 'eof' || (t.type === 'punct' && t.value === '}');
  }
  function consumeSemi() {
    if (tryEat('punct', ';')) return;
    if (canAutoSemi()) return;
    const t = peek();
    throw new Error(`Expected ';' got ${t.type} ${JSON.stringify(t.value)} at ${t.line}:${t.col}`);
  }

  function pushScope(kind) {
    const isFn = kind === 'function';
    const sc = {
      id: ++fnSeq,
      kind,
      parent: currentScope,
      fnScope: isFn ? null : currentScope.fnScope,
      depth: currentScope.depth + 1,
      bindings: new Map(),
      lexicalDeclsInFn: isFn ? new Map() : currentScope.fnScope.lexicalDeclsInFn,
      orderCounter: 0,
    };
    if (isFn) sc.fnScope = sc;
    if (sc.depth > maxDepth) maxDepth = sc.depth;
    currentScope = sc;
    return sc;
  }
  function popScope() { currentScope = currentScope.parent; }

  function declare(name, kind, tok, initialized = false) {
    if (!name || name === '<computed>') return;
    const target = (kind === 'var') ? currentScope.fnScope : currentScope;
    const order = ++target.orderCounter;
    if (!target.bindings.has(name) || kind === 'var') {
      target.bindings.set(name, {
        kind,
        initialized: kind === 'var' || kind === 'function' || kind === 'param' || kind === 'catch' || initialized,
        order,
        line: tok.line,
        col: tok.col,
        fnId: currentScope.fnScope.id,
        blockId: target.id,
      });
    } else if (initialized) {
      target.bindings.get(name).initialized = true;
    }
    if (kind === 'const' || kind === 'let' || kind === 'class') {
      const m = currentScope.fnScope.lexicalDeclsInFn;
      if (!m.has(name)) m.set(name, []);
      m.get(name).push({ kind, line: tok.line, col: tok.col, blockId: target.id });
    }
  }

  function markInitialized(name) {
    const b = currentScope.bindings.get(name);
    if (b) b.initialized = true;
  }

  function resolve(name) {
    for (let s = currentScope; s; s = s.parent) {
      if (s.bindings.has(name)) return { scope: s, binding: s.bindings.get(name) };
    }
    return null;
  }

  function recordRef(tok, optsRef = {}) {
    const name = tok.value;
    const inTypeof = !!optsRef.inTypeof;
    const r = resolve(name);
    allRefs.push({ name, line: tok.line, col: tok.col, resolved: !!r, inTypeof, inTry: currentTryDepth > 0 });
    if (r) {
      // Check eager TDZ inside same block & same defer level
      if (r.scope === currentScope && !r.binding.initialized && currentDeferDepth === 0 &&
          (r.binding.kind === 'const' || r.binding.kind === 'let' || r.binding.kind === 'class')) {
        findings.push({
          kind: 'SAME_BLOCK_TDZ',
          name,
          ref_line: tok.line,
          ref_col: tok.col,
          decl_kind: r.binding.kind,
          decl_line: r.binding.line,
          decl_col: r.binding.col,
          in_try: currentTryDepth > 0,
        });
      }
      return;
    }
    if (inTypeof) return;
    // Check if declared anywhere inside the enclosing function (sibling / nested block!)
    const sibDecls = [];
    for (let s = currentScope.fnScope; s; s = s.parent) {
      if (s.lexicalDeclsInFn && s.lexicalDeclsInFn.has(name)) {
        for (const d of s.lexicalDeclsInFn.get(name)) sibDecls.push(d);
      }
      if (s.parent === null) break;
      s = s.parent.fnScope;
      if (s.lexicalDeclsInFn && s.lexicalDeclsInFn.has(name)) {
        for (const d of s.lexicalDeclsInFn.get(name)) sibDecls.push(d);
      }
      break;
    }
    const localSib = currentScope.fnScope.lexicalDeclsInFn.get(name) || [];
    if (localSib.length) {
      findings.push({
        kind: 'OUT_OF_SCOPE_LEXICAL',
        name,
        ref_line: tok.line,
        ref_col: tok.col,
        decls: localSib,
        in_try: currentTryDepth > 0,
      });
    } else if (!RUNTIME_GLOBALS.has(name)) {
      findings.push({
        kind: currentTryDepth > 0 ? 'UNDECLARED_IN_TRY' : 'UNDECLARED_IDENT',
        name,
        ref_line: tok.line,
        ref_col: tok.col,
        in_try: currentTryDepth > 0,
      });
    }
  }

  // Hoist `var` and block/function declarations in a statement list BEFORE executing it
  // We do lightweight token-balanced pre-scan of the current block ONLY at depth 0 of that block
  function prescanBlockDecls(startIdx, stopAtBrace) {
    let p = startIdx;
    let brace = 0, paren = 0, brack = 0;
    const isIdTok = t => t.type === 'id' || (t.type === 'kw' && (t.value === 'async' || t.value === 'let'));
    function skipBalancedToSemiOrBrace() {
      // No-op helper not needed; outer loop tracks depth
    }
    while (p < tokens.length) {
      const t = tokens[p];
      if (t.type === 'eof') break;
      if (stopAtBrace && brace === 0 && paren === 0 && brack === 0 && t.type === 'punct' && t.value === '}') break;
      if (t.type === 'punct' && t.value === '{') { brace++; p++; continue; }
      if (t.type === 'punct' && t.value === '}') { brace--; p++; continue; }
      if (t.type === 'punct' && t.value === '(') { paren++; p++; continue; }
      if (t.type === 'punct' && t.value === ')') { paren--; p++; continue; }
      if (t.type === 'punct' && t.value === '[') { brack++; p++; continue; }
      if (t.type === 'punct' && t.value === ']') { brack--; p++; continue; }
      if (brace === 0 && paren === 0 && brack === 0) {
        if (t.type === 'kw' && t.value === 'function') {
          let q = p + 1;
          if (tokens[q] && tokens[q].type === 'punct' && tokens[q].value === '*') q++;
          if (tokens[q] && (tokens[q].type === 'id' || isIdTok(tokens[q]))) {
            // Check not preceded by binary/expr context that makes it FunctionExpression
            const prevT = p > startIdx ? tokens[p - 1] : null;
            const stmtStart = !prevT || (prevT.type === 'punct' && (prevT.value === ';' || prevT.value === '}' || prevT.value === '{' || prevT.value === ':')) ||
              (prevT.type === 'kw' && (prevT.value === 'else' || prevT.value === 'export' || prevT.value === 'default'));
            if (stmtStart) declare(tokens[q].value, 'function', tokens[q], true);
          }
        } else if (t.type === 'kw' && (t.value === 'const' || t.value === 'let' || t.value === 'class')) {
          const prevT = p > startIdx ? tokens[p - 1] : null;
          const isMember = prevT && prevT.type === 'punct' && (prevT.value === '.' || prevT.value === '?.');
          const nextT = tokens[p + 1];
          const isPropKey = nextT && nextT.type === 'punct' && nextT.value === ':';
          if (isMember || isPropKey) { p++; continue; }
          if (t.value === 'class') {
            const stmtStart = !prevT || (prevT.type === 'punct' && (prevT.value === ';' || prevT.value === '}' || prevT.value === '{')) ||
              (prevT.type === 'kw' && (prevT.value === 'else' || prevT.value === 'export'));
            if (stmtStart && nextT && isIdTok(nextT)) {
              declare(nextT.value, 'class', nextT, false);
            }
          } else if (t.value === 'const' || (t.value === 'let' && nextT && (isIdTok(nextT) || (nextT.type === 'punct' && (nextT.value === '{' || nextT.value === '['))))) {
            // Collect bound identifiers in top-level declarator(s) up to statement end
            let q = p + 1;
            let lb = 0, lp = 0, lk = 0;
            while (q < tokens.length) {
              const qt = tokens[q];
              if (qt.type === 'eof') break;
              if (lb === 0 && lp === 0 && lk === 0) {
                if (qt.type === 'punct' && qt.value === ';') break;
                if (qt.type === 'punct' && qt.value === '}') break;
                if (qt.nl && qt.type !== 'punct' && tokens[q - 1] && !(tokens[q - 1].type === 'punct' && (tokens[q - 1].value === '=' || tokens[q - 1].value === ','))) break;
              }
              if (qt.type === 'punct' && qt.value === '(') lp++;
              else if (qt.type === 'punct' && qt.value === ')') lp--;
              else if (qt.type === 'punct' && qt.value === '[') lk++;
              else if (qt.type === 'punct' && qt.value === ']') lk--;
              else if (qt.type === 'punct' && qt.value === '{') lb++;
              else if (qt.type === 'punct' && qt.value === '}') lb--;
              q++;
            }
            registerDeclPatternTokens(p + 1, q, t.value);
          }
        }
      }
      p++;
    }
  }

  function registerDeclPatternTokens(from, to, kind) {
    let q = from;
    function skipExpr(end) {
      let b = 0, pr = 0, br = 0;
      while (q < end) {
        const t = tokens[q];
        if (b === 0 && pr === 0 && br === 0 && t.type === 'punct' && (t.value === ',' || t.value === ';' || t.value === '}')) break;
        if (t.type === 'punct' && t.value === '{') b++;
        else if (t.type === 'punct' && t.value === '}') b--;
        else if (t.type === 'punct' && t.value === '(') pr++;
        else if (t.type === 'punct' && t.value === ')') pr--;
        else if (t.type === 'punct' && t.value === '[') br++;
        else if (t.type === 'punct' && t.value === ']') br--;
        q++;
      }
    }
    function walkPat(end) {
      if (q >= end) return;
      const t = tokens[q];
      if (t.type === 'punct' && t.value === '{') {
        q++;
        while (q < end && !(tokens[q].type === 'punct' && tokens[q].value === '}')) {
          const guardQ = q;
          if (tokens[q].type === 'punct' && tokens[q].value === '...') {
            q++; walkPat(end); if (q < end && tokens[q] && tokens[q].value === ',') q++; continue;
          }
          if (tokens[q].type === 'punct' && tokens[q].value === '[') {
            let br = 1; q++;
            while (q < end && br > 0) {
              if (tokens[q].type === 'punct' && tokens[q].value === '[') br++;
              else if (tokens[q].type === 'punct' && tokens[q].value === ']') br--;
              q++;
            }
            if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === ':') { q++; walkPat(end); }
          } else {
            const keyTok = tokens[q]; q++;
            if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === ':') {
              q++; walkPat(end);
            } else if (keyTok.type === 'id' || keyTok.type === 'kw') {
              declare(keyTok.value, kind, keyTok, false);
            }
          }
          if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === '=') { q++; skipExpr(end); }
          if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === ',') q++;
          if (q <= guardQ) q++;
        }
        if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === '}') q++;
      } else if (t.type === 'punct' && t.value === '[') {
        q++;
        while (q < end && !(tokens[q].type === 'punct' && tokens[q].value === ']')) {
          const guardQ = q;
          if (tokens[q].type === 'punct' && tokens[q].value === ',') { q++; continue; }
          if (tokens[q].type === 'punct' && tokens[q].value === '...') { q++; }
          walkPat(end);
          if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === '=') { q++; skipExpr(end); }
          if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === ',') q++;
          if (q <= guardQ) q++;
        }
        if (q < end && tokens[q] && tokens[q].type === 'punct' && tokens[q].value === ']') q++;
      } else if (t.type === 'id' || t.type === 'kw') {
        declare(t.value, kind, t, false);
        q++;
      } else {
        q++;
      }
    }
    while (q < to) {
      const guardQ = q;
      walkPat(to);
      if (q < to && tokens[q].type === 'punct' && tokens[q].value === '=') { q++; skipExpr(to); }
      if (q < to && tokens[q].type === 'punct' && tokens[q].value === ',') { q++; continue; }
      if (q <= guardQ) q++;
      break;
    }
  }

  function isPropNameToken(t) {
    return t.type === 'id' || t.type === 'kw' || t.type === 'string' || t.type === 'number' || t.type === 'private_id';
  }

  function parseBindingPattern(kind, initialized = false, collected = null) {
    if (at('punct', '{')) {
      eat('punct', '{');
      while (!at('punct', '}')) {
        if (tryEat('punct', '...')) {
          parseBindingPattern(kind, initialized, collected);
          tryEat('punct', ',');
          continue;
        }
        if (at('punct', '[')) {
          eat('punct', '[');
          parseExpression();
          eat('punct', ']');
          eat('punct', ':');
          parseBindingPattern(kind, initialized, collected);
        } else {
          const key = peek();
          if (!isPropNameToken(key)) throw new Error(`Bad object pattern key at ${key.line}:${key.col}`);
          pos++;
          if (tryEat('punct', ':')) {
            parseBindingPattern(kind, initialized, collected);
          } else {
            declare(key.value, kind, key, initialized);
            if (initialized) markInitialized(key.value);
            if (collected) collected.push(key.value);
          }
        }
        if (tryEat('punct', '=')) parseAssignmentExpression();
        if (!at('punct', '}')) eat('punct', ',');
      }
      eat('punct', '}');
    } else if (at('punct', '[')) {
      eat('punct', '[');
      while (!at('punct', ']')) {
        if (tryEat('punct', ',')) continue;
        if (tryEat('punct', '...')) {
          parseBindingPattern(kind, initialized, collected);
          tryEat('punct', ',');
          continue;
        }
        parseBindingPattern(kind, initialized, collected);
        if (tryEat('punct', '=')) parseAssignmentExpression();
        if (!at('punct', ']')) eat('punct', ',');
      }
      eat('punct', ']');
    } else {
      const idTok = peek();
      if (idTok.type !== 'id' && idTok.type !== 'kw') {
        throw new Error(`Expected binding identifier at ${idTok.line}:${idTok.col}`);
      }
      pos++;
      declare(idTok.value, kind, idTok, initialized);
      if (initialized) markInitialized(idTok.value);
      if (collected) collected.push(idTok.value);
    }
    return collected;
  }

  function parseFunctionBody(paramsFn, pushNewScope = true) {
    const savedDefer = currentDeferDepth;
    if (pushNewScope) {
      pushScope('function');
      currentDeferDepth++;
    }
    paramsFn();
    const bodyStart = pos + 1;
    eat('punct', '{');
    prescanBlockDecls(bodyStart, true);
    while (!at('punct', '}')) parseStatement();
    eat('punct', '}');
    if (pushNewScope) {
      currentDeferDepth = savedDefer;
      popScope();
    }
  }

  function parseFormalParams() {
    eat('punct', '(');
    while (!at('punct', ')')) {
      tryEat('punct', '...');
      parseBindingPattern('param', true);
      if (tryEat('punct', '=')) parseAssignmentExpression();
      if (!at('punct', ')')) eat('punct', ',');
    }
    eat('punct', ')');
  }

  function parseArrowWithSavedParams(paramStartPos) {
    // Re-parse tokens[paramStartPos .. before '=>'] as formal parameter pattern inside a fresh function scope!
    const arrowPos = pos;
    const savedDefer = currentDeferDepth;
    pushScope('function');
    currentDeferDepth++;
    // Walk tokens from paramStartPos to arrowPos in param mode
    const endPos = arrowPos;
    pos = paramStartPos;
    if (at('punct', '(')) {
      eat('punct', '(');
      while (pos < endPos && !at('punct', ')')) {
        tryEat('punct', '...');
        parseBindingPattern('param', true);
        if (tryEat('punct', '=')) parseAssignmentExpression();
        if (!at('punct', ')')) eat('punct', ',');
      }
      eat('punct', ')');
    } else {
      const pTok = peek();
      pos++;
      declare(pTok.value, 'param', pTok, true);
    }
    pos = arrowPos;
    eat('punct', '=>');
    if (at('punct', '{')) {
      eat('punct', '{');
      prescanBlockDecls(pos, true);
      while (!at('punct', '}')) parseStatement();
      eat('punct', '}');
    } else {
      parseAssignmentExpression();
    }
    currentDeferDepth = savedDefer;
    popScope();
  }

  function looksLikeArrow() {
    const t0 = peek();
    if ((t0.type === 'id' || (t0.type === 'kw' && (t0.value === 'yield' || t0.value === 'await'))) &&
        peek(1).type === 'punct' && peek(1).value === '=>' && !peek(1).nl) {
      return true;
    }
    if ((t0.type === 'id' || t0.type === 'kw') && t0.value === 'async') {
      const t1 = peek(1);
      if ((t1.type === 'id' || (t1.type === 'kw' && t1.value === 'await')) && peek(2).type === 'punct' && peek(2).value === '=>' && !peek(2).nl) return true;
      if (t1.type === 'punct' && t1.value === '(' && !t1.nl) {
        let p = pos + 2, d = 1;
        while (p < tokens.length && d > 0) {
          if (tokens[p].type === 'punct' && tokens[p].value === '(') d++;
          else if (tokens[p].type === 'punct' && tokens[p].value === ')') d--;
          p++;
        }
        return tokens[p] && tokens[p].type === 'punct' && tokens[p].value === '=>' && !tokens[p].nl;
      }
    }
    if (t0.type === 'punct' && t0.value === '(') {
      let p = pos + 1, d = 1;
      while (p < tokens.length && d > 0) {
        if (tokens[p].type === 'punct' && tokens[p].value === '(') d++;
        else if (tokens[p].type === 'punct' && tokens[p].value === ')') d--;
        p++;
      }
      return tokens[p] && tokens[p].type === 'punct' && tokens[p].value === '=>' && !tokens[p].nl;
    }
    return false;
  }

  function parseClass(isExpr) {
    eat('kw', 'class');
    const savedDefer = currentDeferDepth;
    let nameTok = null;
    if (at('id') || (at('kw') && peek().value !== 'extends')) {
      nameTok = peek(); pos++;
      if (!isExpr) declare(nameTok.value, 'class', nameTok, true);
    }
    let pushed = false;
    if (isExpr && nameTok) {
      pushScope('block');
      declare(nameTok.value, 'class', nameTok, true);
      pushed = true;
    }
    if (tryEat('kw', 'extends')) parseLeftHandSideExpression();
    eat('punct', '{');
    while (!at('punct', '}')) {
      if (tryEat('punct', ';')) continue;
      if (at('kw', 'static') && peek(1).type === 'punct' && peek(1).value === '{') {
        eat('kw', 'static');
        eat('punct', '{');
        pushScope('function');
        currentDeferDepth++;
        prescanBlockDecls(pos, true);
        while (!at('punct', '}')) parseStatement();
        eat('punct', '}');
        currentDeferDepth = savedDefer;
        popScope();
        continue;
      }
      tryEat('kw', 'static');
      if (at('kw', 'async') && !peek(1).nl && !at('punct', '(') && !at('punct', '=') && !at('punct', ';')) pos++;
      tryEat('punct', '*');
      if ((at('id', 'get') || at('id', 'set')) && !at('punct', '(') && !at('punct', '=') && !at('punct', ';')) pos++;
      if (at('punct', '[')) {
        eat('punct', '['); parseAssignmentExpression(); eat('punct', ']');
      } else {
        pos++;
      }
      if (at('punct', '(')) {
        parseFunctionBody(() => parseFormalParams(), true);
      } else {
        if (tryEat('punct', '=')) {
          currentDeferDepth++;
          parseAssignmentExpression();
          currentDeferDepth = savedDefer;
        }
        consumeSemi();
      }
    }
    eat('punct', '}');
    if (pushed) popScope();
  }

  function parseObjectLiteral() {
    eat('punct', '{');
    while (!at('punct', '}')) {
      if (tryEat('punct', '...')) {
        parseAssignmentExpression();
        if (!at('punct', '}')) eat('punct', ',');
        continue;
      }
      let isAsync = false;
      if (at('kw', 'async') && !(peek(1).type === 'punct' && (peek(1).value === ':' || peek(1).value === ',' || peek(1).value === '}' || peek(1).value === '('))) {
        isAsync = true; pos++;
      }
      const isGen = !!tryEat('punct', '*');
      if ((at('id', 'get') || at('id', 'set')) && peek(1).type !== 'punct' || (at('id', 'get') && peek(1).type === 'punct' && peek(1).value === '[')) {
        if (!isAsync && !isGen && !(peek(1).type === 'punct' && (peek(1).value === ':' || peek(1).value === ',' || peek(1).value === '}' || peek(1).value === '('))) {
          pos++;
        }
      }
      let shorthandTok = null;
      if (at('punct', '[')) {
        eat('punct', '[');
        parseAssignmentExpression();
        eat('punct', ']');
      } else {
        const kt = peek();
        if (!isPropNameToken(kt)) throw new Error(`Bad object literal key ${kt.type}:${kt.value} at ${kt.line}:${kt.col}`);
        pos++;
        if (kt.type === 'id' || kt.type === 'kw') shorthandTok = kt;
      }
      if (at('punct', '(')) {
        parseFunctionBody(() => parseFormalParams(), true);
      } else if (tryEat('punct', ':')) {
        parseAssignmentExpression();
      } else {
        // Shorthand `{ x }` or `{ x = default }` in destructuring pattern when parsed as expr then `=`
        if (shorthandTok && shorthandTok.type !== 'kw') recordRef(shorthandTok);
        if (tryEat('punct', '=')) parseAssignmentExpression();
      }
      if (!at('punct', '}')) eat('punct', ',');
    }
    eat('punct', '}');
  }

  function parseTemplateLiteral(firstTok) {
    if (firstTok.type === 'template_no_sub') return;
    // template_head parsed; scan expression inside ${...}, then middle/tail!
    while (true) {
      parseExpression();
      const nt = peek();
      if (nt.type === 'template_middle') { pos++; continue; }
      if (nt.type === 'template_tail') { pos++; return; }
      throw new Error(`Expected template continuation at ${nt.line}:${nt.col}, got ${nt.type} ${nt.value}`);
    }
  }

  function parsePrimary() {
    const t = peek();
    if (at('kw', 'function')) {
      eat('kw', 'function');
      tryEat('punct', '*');
      let fnName = null;
      if (at('id')) { fnName = peek(); pos++; }
      const outerScopePush = !!fnName;
      if (outerScopePush) {
        pushScope('block');
        declare(fnName.value, 'function', fnName, true);
      }
      parseFunctionBody(() => parseFormalParams(), true);
      if (outerScopePush) popScope();
      return;
    }
    if (at('kw', 'async') && peek(1).type === 'kw' && peek(1).value === 'function' && !peek(1).nl) {
      eat('kw', 'async');
      eat('kw', 'function');
      tryEat('punct', '*');
      let fnName = null;
      if (at('id')) { fnName = peek(); pos++; }
      const outerScopePush = !!fnName;
      if (outerScopePush) {
        pushScope('block');
        declare(fnName.value, 'function', fnName, true);
      }
      parseFunctionBody(() => parseFormalParams(), true);
      if (outerScopePush) popScope();
      return;
    }
    if (at('kw', 'class')) {
      parseClass(true);
      return;
    }
    if (at('punct', '{')) {
      parseObjectLiteral();
      return;
    }
    if (at('punct', '[')) {
      eat('punct', '[');
      while (!at('punct', ']')) {
        if (tryEat('punct', ',')) continue;
        tryEat('punct', '...');
        parseAssignmentExpression();
        if (!at('punct', ']')) eat('punct', ',');
      }
      eat('punct', ']');
      return;
    }
    if (at('punct', '(')) {
      eat('punct', '(');
      parseExpression();
      eat('punct', ')');
      return;
    }
    if (t.type === 'template_no_sub' || t.type === 'template_head') {
      pos++;
      parseTemplateLiteral(t);
      return;
    }
    if (t.type === 'string' || t.type === 'number' || t.type === 'regex' || t.type === 'private_id') {
      pos++;
      return;
    }
    if (t.type === 'kw' && (t.value === 'this' || t.value === 'super' || t.value === 'true' || t.value === 'false' || t.value === 'null' || t.value === 'import')) {
      pos++;
      if (t.value === 'import' && tryEat('punct', '.')) { pos++; } // import.meta
      return;
    }
    if (at('kw', 'new') && peek(1).type === 'punct' && peek(1).value === '.') {
      pos += 2; pos++; // new.target
      return;
    }
    if (t.type === 'id' || (t.type === 'kw' && (t.value === 'async' || t.value === 'yield' || t.value === 'await'))) {
      pos++;
      recordRef(t);
      return;
    }
    throw new Error(`Unexpected token in expression ${t.type} ${JSON.stringify(t.value)} at ${t.line}:${t.col}`);
  }

  function parseMemberAndCallSuffix(isNewExpr = false) {
    while (true) {
      if (tryEat('punct', '.') || tryEat('punct', '?.')) {
        if (at('punct', '[')) {
          eat('punct', '['); parseExpression(); eat('punct', ']');
        } else if (at('punct', '(')) {
          // opt?.(args)
          eat('punct', '(');
          while (!at('punct', ')')) {
            tryEat('punct', '...');
            parseAssignmentExpression();
            if (!at('punct', ')')) eat('punct', ',');
          }
          eat('punct', ')');
        } else {
          const prop = peek();
          if (!isPropNameToken(prop)) throw new Error(`Expected property name at ${prop.line}:${prop.col}`);
          pos++;
        }
        continue;
      }
      if (at('punct', '[')) {
        eat('punct', '['); parseExpression(); eat('punct', ']');
        continue;
      }
      if (at('punct', '(')) {
        eat('punct', '(');
        while (!at('punct', ')')) {
          tryEat('punct', '...');
          parseAssignmentExpression();
          if (!at('punct', ')')) eat('punct', ',');
        }
        eat('punct', ')');
        if (isNewExpr) return; // arguments bound to inner new
        continue;
      }
      if (peek().type === 'template_no_sub' || peek().type === 'template_head') {
        const tt = peek(); pos++; parseTemplateLiteral(tt);
        continue;
      }
      break;
    }
  }

  function parseLeftHandSideExpression() {
    if (at('kw', 'new')) {
      if (peek(1).type === 'punct' && peek(1).value === '.') {
        pos += 2; pos++;
      } else {
        eat('kw', 'new');
        parseLeftHandSideExpression();
        if (at('punct', '(')) {
          eat('punct', '(');
          while (!at('punct', ')')) {
            tryEat('punct', '...');
            parseAssignmentExpression();
            if (!at('punct', ')')) eat('punct', ',');
          }
          eat('punct', ')');
        }
        parseMemberAndCallSuffix(false);
        return;
      }
    } else {
      parsePrimary();
    }
    parseMemberAndCallSuffix(false);
  }

  function parseUpdateExpression() {
    if (at('punct', '++') || at('punct', '--')) {
      pos++;
      parseUnaryExpression();
      return;
    }
    parseLeftHandSideExpression();
    if (!peek().nl && (at('punct', '++') || at('punct', '--'))) pos++;
  }

  function parseUnaryExpression() {
    const t = peek();
    if (t.type === 'kw' && t.value === 'typeof') {
      pos++;
      // Bare identifier operand of typeof NEVER throws ReferenceError!
      // Be careful: `typeof x.y` or `typeof x[0]` DOES evaluate `x` directly, not bare `typeof x`.
      // Note `typeof (x)` also doesn't throw, whereas `typeof (x.y)` throws.
      if (peek().type === 'id' && !(peek(1).type === 'punct' && (peek(1).value === '.' || peek(1).value === '?.' || peek(1).value === '[' || peek(1).value === '(' || peek(1).value === '`'))) {
        const idT = peek(); pos++;
        recordRef(idT, { inTypeof: true });
        return;
      }
      parseUnaryExpression();
      return;
    }
    if ((t.type === 'kw' && (t.value === 'delete' || t.value === 'void' || t.value === 'await')) ||
        (t.type === 'punct' && (t.value === '!' || t.value === '~' || t.value === '+' || t.value === '-'))) {
      pos++;
      parseUnaryExpression();
      return;
    }
    parseUpdateExpression();
  }

  const BIN_PREC = {
    '??': 3, '||': 4, '&&': 5, '|': 6, '^': 7, '&': 8,
    '==': 9, '!=': 9, '===': 9, '!==': 9,
    '<': 10, '<=': 10, '>': 10, '>=': 10, 'in': 10, 'instanceof': 10,
    '<<': 11, '>>': 11, '>>>': 11,
    '+': 12, '-': 12,
    '*': 13, '/': 13, '%': 13,
    '**': 14,
  };
  const ASSIGN_OPS = new Set([
    '=', '+=', '-=', '*=', '/=', '%=', '**=', '<<=', '>>=', '>>>=', '&=', '|=', '^=', '&&=', '||=', '??='
  ]);

  function parseBinaryExpression(minPrec = 1) {
    parseUnaryExpression();
    while (true) {
      const t = peek();
      const op = (t.type === 'punct' || t.type === 'kw') ? t.value : null;
      const prec = op ? BIN_PREC[op] : undefined;
      if (!prec || prec < minPrec) break;
      pos++;
      const nextMin = op === '**' ? prec : prec + 1;
      parseBinaryExpression(nextMin);
    }
  }

  function parseConditionalExpression() {
    parseBinaryExpression(1);
    if (tryEat('punct', '?')) {
      parseAssignmentExpression();
      eat('punct', ':');
      parseAssignmentExpression();
    }
  }

  function parseAssignmentExpression() {
    if (at('kw', 'yield')) {
      eat('kw', 'yield');
      if (!peek().nl && (tryEat('punct', '*'), true) && !canAutoSemi() && !at('punct', ')') && !at('punct', ']') && !at('punct', ',') && !at('punct', ':')) {
        parseAssignmentExpression();
      }
      return;
    }
    if (looksLikeArrow()) {
      if ((at('id', 'async') || at('kw', 'async')) && !(peek(1).type === 'punct' && peek(1).value === '=>')) {
        pos++;
      }
      const pStart = pos;
      // Fast scan past param header to '=>'
      if (at('punct', '(')) {
        let d = 1; pos++;
        while (pos < tokens.length && d > 0) {
          if (at('punct', '(')) d++;
          else if (at('punct', ')')) d--;
          pos++;
        }
      } else {
        pos++;
      }
      parseArrowWithSavedParams(pStart);
      return;
    }
    parseConditionalExpression();
    if (peek().type === 'punct' && ASSIGN_OPS.has(peek().value)) {
      pos++;
      parseAssignmentExpression();
    }
  }

  function parseExpression() {
    parseAssignmentExpression();
    while (tryEat('punct', ',')) parseAssignmentExpression();
  }

  function parseVarDeclList(kind, inForHeader = false) {
    while (true) {
      const boundNames = [];
      parseBindingPattern(kind, false, boundNames);
      if (tryEat('punct', '=')) {
        parseAssignmentExpression();
      }
      for (const bn of boundNames) markInitialized(bn);
      if (!tryEat('punct', ',')) break;
    }
    if (!inForHeader) consumeSemi();
  }

  function parseStatement() {
    const t = peek();
    if (++parseSteps > MAX_PARSE_STEPS) {
      throw new Error(`Parser step guard exceeded (${parseSteps} > ${MAX_PARSE_STEPS}) at ${t.line}:${t.col} token=${t.type}:${t.value}`);
    }
    if (at('eof')) {
      throw new Error(`Unexpected EOF inside parseStatement at ${t.line}:${t.col}`);
    }
    if (tryEat('punct', ';')) return;
    if (at('punct', '{')) {
      pushScope('block');
      eat('punct', '{');
      prescanBlockDecls(pos, true);
      while (!at('punct', '}')) parseStatement();
      eat('punct', '}');
      popScope();
      return;
    }
    if (at('kw', 'var')) { eat('kw', 'var'); parseVarDeclList('var'); return; }
    if (at('kw', 'const')) { eat('kw', 'const'); parseVarDeclList('const'); return; }
    if (at('kw', 'let') || (at('id', 'let') && isLetDeclStart())) {
      pos++; parseVarDeclList('let'); return;
    }
    if (at('kw', 'class')) { parseClass(false); return; }
    if (at('kw', 'function') || (at('kw', 'async') && peek(1).type === 'kw' && peek(1).value === 'function' && !peek(1).nl)) {
      tryEat('kw', 'async');
      eat('kw', 'function');
      tryEat('punct', '*');
      const nameTok = peek(); pos++;
      declare(nameTok.value, 'function', nameTok, true);
      parseFunctionBody(() => parseFormalParams(), true);
      return;
    }
    if (at('kw', 'if')) {
      eat('kw', 'if'); eat('punct', '('); parseExpression(); eat('punct', ')');
      parseStatement();
      if (tryEat('kw', 'else')) parseStatement();
      return;
    }
    if (at('kw', 'while')) {
      eat('kw', 'while'); eat('punct', '('); parseExpression(); eat('punct', ')');
      parseStatement();
      return;
    }
    if (at('kw', 'do')) {
      eat('kw', 'do'); parseStatement(); eat('kw', 'while'); eat('punct', '('); parseExpression(); eat('punct', ')');
      tryEat('punct', ';');
      return;
    }
    if (at('kw', 'for')) {
      eat('kw', 'for');
      tryEat('kw', 'await');
      eat('punct', '(');
      pushScope('block');
      if (!at('punct', ';')) {
        if (at('kw', 'const') || at('kw', 'var') || at('kw', 'let') || (at('id', 'let') && isLetDeclStart())) {
          const dk = peek().value; pos++;
          // Check for `for (const/let/var pat of/in expr)` vs `for (init; cond; upd)`
          const isForInOf = checkForInOfHeader();
          if (isForInOf) {
            parseBindingPattern(dk, true);
            if (tryEat('kw', 'in') || tryEat('id', 'of') || tryEat('kw', 'of')) { /* ok */ }
            else throw new Error(`Expected 'in'/'of' in for-loop at ${peek().line}:${peek().col}`);
            parseExpression();
            eat('punct', ')');
            parseStatement();
            popScope();
            return;
          } else {
            parseVarDeclList(dk, true);
            eat('punct', ';');
          }
        } else {
          // Expression initializer OR `for (lhs of/in expr)`
          if (checkExprForInOf()) {
            parseLeftHandSideExpression();
            if (!(tryEat('kw', 'in') || tryEat('id', 'of'))) throw new Error(`Expected in/of at ${peek().line}:${peek().col}`);
            parseExpression();
            eat('punct', ')');
            parseStatement();
            popScope();
            return;
          }
          parseExpression();
          eat('punct', ';');
        }
      } else {
        eat('punct', ';');
      }
      if (!at('punct', ';')) parseExpression();
      eat('punct', ';');
      if (!at('punct', ')')) parseExpression();
      eat('punct', ')');
      parseStatement();
      popScope();
      return;
    }
    if (at('kw', 'switch')) {
      eat('kw', 'switch'); eat('punct', '('); parseExpression(); eat('punct', ')');
      eat('punct', '{');
      pushScope('block');
      prescanBlockDecls(pos, true);
      while (!at('punct', '}')) {
        if (tryEat('kw', 'case')) { parseExpression(); eat('punct', ':'); }
        else if (tryEat('kw', 'default')) { eat('punct', ':'); }
        else parseStatement();
      }
      eat('punct', '}');
      popScope();
      return;
    }
    if (at('kw', 'try')) {
      eat('kw', 'try');
      currentTryDepth++;
      parseStatement();
      currentTryDepth--;
      if (tryEat('kw', 'catch')) {
        pushScope('block');
        if (tryEat('punct', '(')) {
          parseBindingPattern('catch', true);
          eat('punct', ')');
        }
        eat('punct', '{');
        prescanBlockDecls(pos, true);
        while (!at('punct', '}')) parseStatement();
        eat('punct', '}');
        popScope();
      }
      if (tryEat('kw', 'finally')) parseStatement();
      return;
    }
    if (at('kw', 'return') || at('kw', 'throw')) {
      pos++;
      if (!canAutoSemi() && !at('punct', ';')) parseExpression();
      consumeSemi();
      return;
    }
    if (at('kw', 'break') || at('kw', 'continue')) {
      pos++;
      if (!canAutoSemi() && (at('id') || at('kw'))) pos++;
      consumeSemi();
      return;
    }
    if (at('kw', 'debugger')) { pos++; consumeSemi(); return; }
    if (at('kw', 'with')) { eat('kw', 'with'); eat('punct', '('); parseExpression(); eat('punct', ')'); parseStatement(); return; }
    // Labelled statement: id : stmt
    if ((t.type === 'id' || t.type === 'kw') && peek(1).type === 'punct' && peek(1).value === ':') {
      pos += 2;
      parseStatement();
      return;
    }
    parseExpression();
    consumeSemi();
  }

  function isLetDeclStart() {
    const nt = peek(1);
    return nt.type === 'id' || (nt.type === 'punct' && (nt.value === '{' || nt.value === '['));
  }

  function checkForInOfHeader() {
    let p = pos, b = 0, pr = 0, br = 0;
    while (p < tokens.length) {
      const tt = tokens[p];
      if (tt.type === 'eof') return false;
      if (b === 0 && pr === 0 && br === 0) {
        if ((tt.type === 'kw' && tt.value === 'in') || (tt.type === 'id' && tt.value === 'of')) return true;
        if (tt.type === 'punct' && (tt.value === ';' || tt.value === '=' || tt.value === ')')) return false;
      }
      if (tt.type === 'punct' && tt.value === '{') b++;
      else if (tt.type === 'punct' && tt.value === '}') b--;
      else if (tt.type === 'punct' && tt.value === '(') pr++;
      else if (tt.type === 'punct' && tt.value === ')') pr--;
      else if (tt.type === 'punct' && tt.value === '[') br++;
      else if (tt.type === 'punct' && tt.value === ']') br--;
      p++;
    }
    return false;
  }

  function checkExprForInOf() {
    let p = pos, b = 0, pr = 0, br = 0;
    while (p < tokens.length) {
      const tt = tokens[p];
      if (tt.type === 'eof') return false;
      if (b === 0 && pr === 0 && br === 0) {
        if ((tt.type === 'kw' && tt.value === 'in') || (tt.type === 'id' && tt.value === 'of')) return true;
        if (tt.type === 'punct' && (tt.value === ';' || tt.value === ')')) return false;
      }
      if (tt.type === 'punct' && tt.value === '{') b++;
      else if (tt.type === 'punct' && tt.value === '}') b--;
      else if (tt.type === 'punct' && tt.value === '(') pr++;
      else if (tt.type === 'punct' && tt.value === ')') pr--;
      else if (tt.type === 'punct' && tt.value === '[') br++;
      else if (tt.type === 'punct' && tt.value === ']') br--;
      p++;
    }
    return false;
  }

  prescanBlockDecls(0, false);
  while (!at('eof')) parseStatement();

  return {
    tokenCount: tokens.length,
    totalRefs: allRefs.length,
    maxScopeDepth: maxDepth,
    findings,
  };
}

if (require.main === module) {
  const fs = require('fs');
  const path = require('path');
  const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));
  const targetPath = process.argv[2] || 'live_snapshots/wf_main_rev29_readback.json';
  const subPaths = process.argv.slice(3);

  const mainWf = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  const parts = libcore.splitLib(mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

  const outOfScopeHits = [];
  const tdzHits = [];
  const unguardedUndeclared = [];
  const tryUndeclared = [];
  const parseErrors = [];
  let mapParsed = 0, nonStubParsed = 0;

  for (const k of Object.keys(parts.map)) {
    const src = libcore.rebuild(parts.lines, parts.map[k]);
    try {
      const res = analyzeScope(src, { params: ['$', '$input'] });
      mapParsed++;
      for (const f of res.findings) {
        const rec = { source: 'MAP:' + k, ...f };
        if (f.kind === 'OUT_OF_SCOPE_LEXICAL') outOfScopeHits.push(rec);
        else if (f.kind === 'SAME_BLOCK_TDZ') tdzHits.push(rec);
        else if (f.kind === 'UNDECLARED_IDENT') unguardedUndeclared.push(rec);
        else if (f.kind === 'UNDECLARED_IN_TRY') tryUndeclared.push(rec);
      }
    } catch (e) {
      parseErrors.push({ source: 'MAP:' + k, error: e.message });
    }
  }

  const wfList = [['main', mainWf], ...subPaths.map(p => [path.basename(p), JSON.parse(fs.readFileSync(p, 'utf8'))])];
  for (const [label, wf] of wfList) {
    for (const n of wf.nodes) {
      if (n.name === 'Shared Library') continue;
      const code = n.parameters && typeof n.parameters.jsCode === 'string' ? n.parameters.jsCode : null;
      if (code === null || libcore.isStub(code)) continue;
      try {
        const res = analyzeScope(code, { params: ['$', '$input', '$json', '$execution', '$runIndex', 'items'] });
        nonStubParsed++;
        for (const f of res.findings) {
          const rec = { source: label + ':' + n.name, ...f };
          if (f.kind === 'OUT_OF_SCOPE_LEXICAL') outOfScopeHits.push(rec);
          else if (f.kind === 'SAME_BLOCK_TDZ') tdzHits.push(rec);
          else if (f.kind === 'UNDECLARED_IDENT') unguardedUndeclared.push(rec);
          else if (f.kind === 'UNDECLARED_IN_TRY') tryUndeclared.push(rec);
        }
      } catch (e) {
        parseErrors.push({ source: label + ':' + n.name, error: e.message });
      }
    }
  }

  console.log(JSON.stringify({
    audited_target: targetPath,
    map_entries_parsed: mapParsed,
    map_entries_total: Object.keys(parts.map).length,
    non_stub_nodes_parsed: nonStubParsed,
    parse_errors_count: parseErrors.length,
    parse_errors: parseErrors.slice(0, 20),
    out_of_scope_lexical_count: outOfScopeHits.length,
    out_of_scope_lexical: outOfScopeHits,
    same_block_tdz_count: tdzHits.length,
    same_block_tdz: tdzHits,
    unguarded_undeclared_count: unguardedUndeclared.length,
    unguarded_undeclared: unguardedUndeclared.slice(0, 40),
    try_undeclared_count: tryUndeclared.length,
    try_undeclared: tryUndeclared.slice(0, 20),
  }, null, 2));
}

module.exports = { tokenize, analyzeScope, RUNTIME_GLOBALS };
