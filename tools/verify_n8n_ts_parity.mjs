#!/usr/bin/env node
/**
 * Automated n8n-vs-TypeScript Parity & Static Dead-Export Gate
 *
 * Implements Drift Entry 22 (Journal 2240, operational_doc v152):
 *   1. Static Dead-Export Gate across core/* and handlers/* (transitive reachability from orchestrator/* + index.ts)
 *   2. Verbatim Prompt & Constant Parity against live n8n Main Rev 49 readback (+ Rev 50 candidate)
 *   3. Placeholder & Em/En-Dash Hygiene Gate (every {{TOKEN}} replaced; zero raw U+2014/U+2013)
 *   4. Pipeline Stage & Rule Capability Parity against Main Rev 49 + Child Rev 27 + Early Alt Rev 42
 *   5. Governance Invariants (04.0 NO REASONING FIELD + Rulings 382/383 isolation)
 *   6. Mirror Parity Check (supabase/functions/debate-engine-ts/ vs vercel-dashboard/engine/)
 *
 * Usage:
 *   node tools/verify_n8n_ts_parity.mjs                  # Human-readable report (exit 0 unless --strict)
 *   node tools/verify_n8n_ts_parity.mjs --json           # Machine-readable JSON report
 *   node tools/verify_n8n_ts_parity.mjs --strict         # Exit 1 if any P0 parity, dead-export, or governance check fails
 *   node tools/verify_n8n_ts_parity.mjs --strict-mirror  # Also fail on supabase/ vs vercel-dashboard/ mirror drift
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const { splitLib } = require(path.join(ROOT, 'tools', 'libcore.js'));

const ARGS = new Set(process.argv.slice(2));
const JSON_MODE = ARGS.has('--json');
const STRICT = ARGS.has('--strict');
const STRICT_MIRROR = ARGS.has('--strict-mirror');

const TS_ROOT = path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts');
const MIRROR_ROOT = path.join(ROOT, 'vercel-dashboard', 'engine');
const REV49_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev49_readback.json');
const REV50_PATH = path.join(ROOT, 'candidate', 'rev50_fixes', 'wf_main_rev50_fixes.json');
const LAYER2_PATH = path.join(ROOT, 'candidate', 'rev50_layer2_commitments', 'wf_main_rev50_layer2_candidate.json');
const CHILD27_PATH = path.join(ROOT, 'live_snapshots', 'wf_child_rev27_readback.json');
const EARLY42_PATH = path.join(ROOT, 'live_snapshots', 'wf_early_alt_rev42_readback.json');

function sha16(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex').slice(0, 16);
}

function md5(str) {
  return crypto.createHash('md5').update(str, 'utf8').digest('hex');
}

function walkTsFiles(dir, relBase = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'tests') continue;
      out.push(...walkTsFiles(full, relBase));
    } else if (ent.isFile() && ent.name.endsWith('.ts') && !ent.name.endsWith('.test.ts')) {
      out.push({
        full,
        rel: path.relative(relBase, full).replace(/\\/g, '/'),
      });
    }
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function stripCommentsAndStrings(src) {
  // Replace comments with spaces while keeping newlines; preserve code structure for symbol scanning.
  return src
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

// ============================================================================
// CHECK 1: STATIC DEAD-EXPORT GATE (TRANSITIVE REACHABILITY)
// ============================================================================

function parseFileExportsAndImports(filePath, relPath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const code = stripCommentsAndStrings(raw);

  // Value exports (exclude export type / export interface)
  const exportsList = [];
  const expRe = /^\s*export\s+(?:async\s+)?(function|const|let|var|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/gm;
  let m;
  while ((m = expRe.exec(code)) !== null) {
    exportsList.push({ kind: m[1], name: m[2], index: m.index });
  }
  // Named re-exports: export { a, b as c } from './x.ts'
  const reExpRe = /^\s*export\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/gm;
  const reExports = [];
  while ((m = reExpRe.exec(code)) !== null) {
    const spec = m[2];
    const items = m[1].split(',').map(s => s.trim()).filter(Boolean);
    for (const it of items) {
      if (/^type\s+/.test(it)) continue;
      const parts = it.split(/\s+as\s+/);
      const orig = parts[0].trim();
      const alias = (parts[1] || parts[0]).trim();
      reExports.push({ orig, alias, spec });
    }
  }
  // Star re-exports: export * from './x.ts'
  const starRe = /^\s*export\s+\*\s+from\s+['"]([^'"]+)['"]/gm;
  const starExports = [];
  while ((m = starRe.exec(code)) !== null) {
    starExports.push(m[1]);
  }

  // Value imports (exclude import type { ... })
  const imports = [];
  const impRe = /import\s+(?!type\b)(?:\{([^}]+)\}|(\*\s+as\s+[A-Za-z_$][A-Za-z0-9_$]*)|([A-Za-z_$][A-Za-z0-9_$]*))\s+from\s+['"]([^'"]+)['"]/gm;
  while ((m = impRe.exec(code)) !== null) {
    const spec = m[4];
    if (m[1]) {
      const items = m[1].split(',').map(s => s.trim()).filter(Boolean);
      for (const it of items) {
        if (/^type\s+/.test(it)) continue;
        const parts = it.split(/\s+as\s+/);
        const orig = parts[0].trim();
        const local = (parts[1] || parts[0]).trim();
        imports.push({ orig, local, spec, star: false });
      }
    } else if (m[2]) {
      const alias = m[2].replace(/^\*\s+as\s+/, '').trim();
      imports.push({ orig: '*', local: alias, spec, star: true });
    } else if (m[3]) {
      imports.push({ orig: 'default', local: m[3].trim(), spec, star: false });
    }
  }

  return { relPath, raw, code, exportsList, reExports, starExports, imports };
}

function resolveImportPath(fromRel, spec) {
  if (!spec.startsWith('.')) return null;
  const baseDir = path.posix.dirname(fromRel);
  let resolved = path.posix.normalize(path.posix.join(baseDir, spec));
  if (!resolved.endsWith('.ts')) resolved += '.ts';
  return resolved;
}

function runDeadExportGate(tsFiles) {
  const parsed = new Map();
  for (const f of tsFiles) {
    parsed.set(f.rel, parseFileExportsAndImports(f.full, f.rel));
  }

  // Build symbol usage graph:
  // For every file, collect which imported symbols are actually referenced in the file body (excluding import lines).
  // Also track file-to-file imported symbols.
  const fileUsedImports = new Map();
  for (const [rel, info] of parsed.entries()) {
    const bodyNoImports = info.code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?/gm, '');
    const used = [];
    for (const imp of info.imports) {
      const target = resolveImportPath(rel, imp.spec);
      if (!target || !parsed.has(target)) continue;
      if (imp.star) {
        // Scan for alias.prop references
        const propRe = new RegExp(`\\b${imp.local}\\.([A-Za-z_$][A-Za-z0-9_$]*)\\b`, 'g');
        let pm;
        const props = new Set();
        while ((pm = propRe.exec(bodyNoImports)) !== null) props.add(pm[1]);
        if (props.size > 0) {
          for (const p of props) used.push({ target, symbol: p });
        } else if (new RegExp(`\\b${imp.local}\\b`).test(bodyNoImports)) {
          // Passed as whole namespace object: mark all exports of target
          const tInfo = parsed.get(target);
          for (const ex of tInfo.exportsList) used.push({ target, symbol: ex.name });
        }
      } else {
        const refRe = new RegExp(`\\b${imp.local}\\b`);
        if (refRe.test(bodyNoImports)) {
          used.push({ target, symbol: imp.orig });
        }
      }
    }
    for (const reEx of info.reExports) {
      const target = resolveImportPath(rel, reEx.spec);
      if (target && parsed.has(target)) {
        used.push({ target, symbol: reEx.orig, viaReExport: reEx.alias });
      }
    }
    for (const starSpec of info.starExports) {
      const target = resolveImportPath(rel, starSpec);
      if (target && parsed.has(target)) {
        for (const ex of parsed.get(target).exportsList) {
          used.push({ target, symbol: ex.name, viaStar: true });
        }
      }
    }
    fileUsedImports.set(rel, used);
  }

  // Approximate per-symbol bodies within each file so we know which exports call which other exports/imports.
  // For conservative accuracy without AST deps: if a file is reached by entrypoints, trace which specific
  // exported symbols are referenced from orchestrator/* or index.ts, and then trace same-file references
  // from each reached symbol's definition slice to the next top-level export.
  function getSymbolSlices(info) {
    const slices = new Map();
    const sorted = [...info.exportsList].sort((a, b) => a.index - b.index);
    for (let i = 0; i < sorted.length; i++) {
      const start = sorted[i].index;
      const end = i + 1 < sorted.length ? sorted[i + 1].index : info.code.length;
      slices.set(sorted[i].name, info.code.slice(start, end));
    }
    return slices;
  }

  const fileSlices = new Map();
  for (const [rel, info] of parsed.entries()) {
    fileSlices.set(rel, getSymbolSlices(info));
  }

  function computeReachable(seedFiles) {
    // Queue of { file, symbol } where symbol === '*' means whole-file module code is live
    const visited = new Set();
    const queue = [];

    for (const sf of seedFiles) {
      if (!parsed.has(sf)) continue;
      queue.push({ file: sf, symbol: '*' });
    }

    while (queue.length > 0) {
      const { file, symbol } = queue.shift();
      const key = `${file}::${symbol}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const info = parsed.get(file);
      if (!info) continue;

      let searchText = '';
      if (symbol === '*') {
        searchText = info.code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?/gm, '');
      } else {
        searchText = fileSlices.get(file)?.get(symbol) || '';
        // Also include top-level non-export helper code in the same file (before first export or non-exported functions)
        const nonExportHelpers = info.code
          .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?/gm, '')
          .replace(/^\s*export\s+(?:async\s+)?(?:function|const|let|var|class)\s+[A-Za-z_$][A-Za-z0-9_$]*[\s\S]*/m, '');
        searchText = searchText + '\n' + nonExportHelpers;
      }

      // 1. Check same-file exports called inside searchText
      for (const ex of info.exportsList) {
        if (ex.name === symbol) continue;
        // Strip own declaration header when symbol === '*'
        const re = new RegExp(`\\b${ex.name}\\b`);
        if (symbol === '*') {
          queue.push({ file, symbol: ex.name });
        } else if (re.test(searchText.replace(new RegExp(`^\\s*export\\s+(?:async\\s+)?(?:function|const|let|var|class)\\s+${symbol}\\b`), ''))) {
          queue.push({ file, symbol: ex.name });
        }
      }

      // 2. Check cross-file imports used in searchText
      for (const imp of info.imports) {
        const target = resolveImportPath(file, imp.spec);
        if (!target || !parsed.has(target)) continue;
        if (imp.star) {
          const propRe = new RegExp(`\\b${imp.local}\\.([A-Za-z_$][A-Za-z0-9_$]*)\\b`, 'g');
          let pm;
          let matched = false;
          while ((pm = propRe.exec(searchText)) !== null) {
            matched = true;
            queue.push({ file: target, symbol: pm[1] });
          }
          if (!matched && new RegExp(`\\b${imp.local}\\b`).test(searchText)) {
            for (const ex of parsed.get(target).exportsList) {
              queue.push({ file: target, symbol: ex.name });
            }
          }
        } else if (new RegExp(`\\b${imp.local}\\b`).test(searchText)) {
          // Resolve re-exports in target
          const tInfo = parsed.get(target);
          const direct = tInfo.exportsList.some(e => e.name === imp.orig);
          if (direct) {
            queue.push({ file: target, symbol: imp.orig });
          } else {
            const reEx = tInfo.reExports.find(r => r.alias === imp.orig);
            if (reEx) {
              const t2 = resolveImportPath(target, reEx.spec);
              if (t2) queue.push({ file: t2, symbol: reEx.orig });
            }
            for (const sp of tInfo.starExports) {
              const t2 = resolveImportPath(target, sp);
              if (t2 && parsed.get(t2)?.exportsList.some(e => e.name === imp.orig)) {
                queue.push({ file: t2, symbol: imp.orig });
              }
            }
          }
        }
      }

      // 3. Re-exports if symbol matches alias
      for (const reEx of info.reExports) {
        if (symbol === '*' || symbol === reEx.alias) {
          const target = resolveImportPath(file, reEx.spec);
          if (target) queue.push({ file: target, symbol: reEx.orig });
        }
      }
      for (const sp of info.starExports) {
        if (symbol === '*') {
          const target = resolveImportPath(file, sp);
          if (target) {
            for (const ex of parsed.get(target)?.exportsList || []) {
              queue.push({ file: target, symbol: ex.name });
            }
          }
        }
      }
    }

    return visited;
  }

  const orchestratorSeeds = tsFiles
    .filter(f => f.rel.startsWith('orchestrator/'))
    .map(f => f.rel);
  const allEntrySeeds = [...orchestratorSeeds, 'index.ts'].filter(r => parsed.has(r));

  const reachOrch = computeReachable(orchestratorSeeds);
  const reachAll = computeReachable(allEntrySeeds);

  // Also detect any cross-file import anywhere in runtime (even from unreached modules) for diagnostics
  const anyRuntimeCallers = new Map();
  for (const [rel, usedList] of fileUsedImports.entries()) {
    for (const u of usedList) {
      const k = `${u.target}::${u.symbol}`;
      if (!anyRuntimeCallers.has(k)) anyRuntimeCallers.set(k, new Set());
      anyRuntimeCallers.get(k).add(rel);
    }
  }

  const targetFiles = tsFiles.filter(
    f =>
      (f.rel.startsWith('core/') || f.rel.startsWith('handlers/')) &&
      f.rel !== 'handlers/index.ts' &&
      f.rel !== 'handlers/phase3_routes.ts',
  );

  const orchestratorReachable = [];
  const httpHandlerOnly = [];
  const deadZeroCallers = [];

  for (const f of targetFiles) {
    const info = parsed.get(f.rel);
    for (const ex of info.exportsList) {
      const k = `${f.rel}::${ex.name}`;
      if (reachOrch.has(k)) {
        orchestratorReachable.push({ file: f.rel, symbol: ex.name, kind: ex.kind });
      } else if (reachAll.has(k)) {
        httpHandlerOnly.push({
          file: f.rel,
          symbol: ex.name,
          kind: ex.kind,
          callers: [...(anyRuntimeCallers.get(k) || [])],
        });
      } else {
        deadZeroCallers.push({
          file: f.rel,
          symbol: ex.name,
          kind: ex.kind,
          unreached_callers: [...(anyRuntimeCallers.get(k) || [])],
        });
      }
    }
  }

  return {
    total_scanned_exports: orchestratorReachable.length + httpHandlerOnly.length + deadZeroCallers.length,
    orchestrator_reachable_count: orchestratorReachable.length,
    http_handler_only_count: httpHandlerOnly.length,
    dead_zero_callers_count: deadZeroCallers.length,
    http_handler_only: httpHandlerOnly,
    dead_zero_callers: deadZeroCallers,
  };
}

// ============================================================================
// CHECK 2: PROMPT & CONSTANT PARITY VS LIVE N8N REV 49 (+ REV 50 CANDIDATE)
// ============================================================================

function loadWorkflowJson(wfPath) {
  if (!fs.existsSync(wfPath)) return null;
  const raw = JSON.parse(fs.readFileSync(wfPath, 'utf8'));
  return raw.workflow || raw.data || raw;
}

function getNodeCode(wf, nodeName) {
  const n = (wf.nodes || []).find(x => x.name === nodeName);
  return n?.parameters?.jsCode || null;
}

function extractJsStringExpr(code, varName) {
  if (!code) return null;
  const re = new RegExp(`(?:const|let|var)\\s+${varName}\\s*=\\s*`);
  const m = re.exec(code);
  if (!m) return null;
  let pos = m.index + m[0].length;
  const parts = [];
  while (pos < code.length) {
    while (pos < code.length && /[\s+]/.test(code[pos])) pos++;
    const ch = code[pos];
    if (ch !== '"' && ch !== "'" && ch !== '`') break;
    let end = pos + 1;
    let escaped = false;
    while (end < code.length) {
      const c = code[end];
      if (escaped) {
        escaped = false;
      } else if (c === '\\') {
        escaped = true;
      } else if (c === ch) {
        break;
      }
      end++;
    }
    if (end >= code.length) return null;
    const literal = code.slice(pos, end + 1);
    try {
      let val;
      if (ch === '"') {
        try {
          val = JSON.parse(literal);
        } catch {
          val = Function(`"use strict"; return (${literal});`)();
        }
      } else {
        val = Function(`"use strict"; return (${literal});`)();
      }
      parts.push(val);
    } catch {
      return null;
    }
    pos = end + 1;
    // Check if followed by `+`
    let look = pos;
    while (look < code.length && /\s/.test(code[look])) look++;
    if (code[look] === '+') {
      pos = look + 1;
    } else {
      break;
    }
  }
  return parts.length > 0 ? parts.join('') : null;
}

function extractJsStringConst(code, constName) {
  return extractJsStringExpr(code, constName);
}

function extractJsStringByAnchor(code, anchorSubstring) {
  if (!code) return null;
  const idx = code.indexOf(anchorSubstring);
  if (idx < 0) return null;
  // Walk backward to nearest `=` followed by quote
  const before = code.slice(Math.max(0, idx - 80), idx);
  const eq = before.lastIndexOf('=');
  if (eq < 0) return null;
  const start = Math.max(0, idx - 80) + eq + 1;
  return extractJsStringExpr('const __X =' + code.slice(start), '__X');
}

function extractTsStringConst(tsCode, exportName) {
  const re = new RegExp(`export\\s+const\\s+${exportName}\\s*=\\s*("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|` + '`(?:[^`\\\\]|\\\\.)*`' + `)`);
  const m = tsCode.match(re);
  if (!m) return null;
  try {
    if (m[1].startsWith('"')) return JSON.parse(m[1]);
    return Function(`"use strict"; return (${m[1]});`)();
  } catch {
    return null;
  }
}

function findLibLineByPrefix(lib, prefix) {
  for (let i = 0; i < lib.length; i++) {
    if (lib[i].includes(prefix)) return { index: i, line: lib[i] };
  }
  return null;
}

function normDashAscii(s) {
  return String(s == null ? '' : s).replace(/\u2014|\u2013/g, '--');
}

// Wave C (v0.15.0) explicitly superseded Rev 49/50 GUARDHOLD clauses (Targets 1 & 4):
// Target 1 replaces the old count-based G4905 "explicitly refuse Strong's parenthetical" sentence
// with GLOSS CHECK-clean WHOLE/PART + L3/L4 guidance; Target 4 expands the bare Sight 1826 label
// into the full unified Luke 1:34+1:35 inline-rows clause. Both replacements are explicitly asserted!
const WAVE_C_GUARDHOLD_SUPERSEDED_RES = [
  /^On Luke 1:34, lay Sight 1826 \(The Promised Sons \.\.\.$/,
  /^the Angel's 'Also' at Luke 1:36\) \(including Luke 1:36-37\)\.$/,
  /^In every round \(CR1 through CR4\) where synerchomai \(G4905\) .*explicitly refuse Strong's parenthetical/,
];

function isStrictApprovedSuperset(tsVal, baseVal, symName = '') {
  if (!tsVal || !baseVal) return false;
  const tsN = normDashAscii(tsVal).replace(/\s+/g, ' ');
  const baseN = normDashAscii(baseVal).replace(/\s+/g, ' ');
  if (tsN.length <= baseN.length) return false;
  if (symName === 'REV50_GUARDHOLD') {
    const hasWaveCReplacements =
      tsN.includes('WHOLE -- mandatory whenever the opponent presses') &&
      tsN.includes('answer Luke 1:34 and Luke 1:35 together in ONE ANSWER block') &&
      !/explicitly refuse Strong's parenthetical/i.test(tsN) &&
      !/\bby reference\b/i.test(tsN);
    if (!hasWaveCReplacements) return false;
  }
  // Split base into sentences/paragraphs and verify every substantive segment is preserved verbatim in tsVal
  const chunks = baseN
    .split(/(?<=[.!?])\s+|\n+/)
    .map(c => c.trim())
    .filter(c => c.length >= 20);
  if (chunks.length === 0) return false;
  // Every chunk must either appear verbatim in tsN, be an explicitly verified Wave C superseded clause,
  // or have its core prefix/suffix preserved around an inline insertion
  const missing = chunks.filter(ch => {
    if (tsN.includes(ch)) return false;
    if (symName === 'REV50_GUARDHOLD' && WAVE_C_GUARDHOLD_SUPERSEDED_RES.some(re => re.test(ch))) {
      return false;
    }
    // Allow inline expansion within a sentence only if >= 75% of the sentence's 5-word shingles appear verbatim in tsN
    const words = ch.split(' ').filter(Boolean);
    if (words.length < 8) return true;
    let total = 0;
    let hits = 0;
    for (let i = 0; i + 5 <= words.length; i++) {
      total++;
      if (tsN.includes(words.slice(i, i + 5).join(' '))) hits++;
    }
    return total === 0 || hits / total < 0.75;
  });
  return missing.length === 0;
}

function runPromptParityCheck(wf49, wf50, wfLayer2) {
  const intakeTs = fs.readFileSync(path.join(TS_ROOT, 'prompts', 'intake_prompts.ts'), 'utf8');
  const panelTs = fs.readFileSync(path.join(TS_ROOT, 'prompts', 'panel_prompts.ts'), 'utf8');
  const stagesPanelTs = fs.readFileSync(path.join(TS_ROOT, 'orchestrator', 'stages_panel.ts'), 'utf8');

  const d149 = getNodeCode(wf49, 'D1 Build');
  const d150 = wf50 ? getNodeCode(wf50, 'D1 Build') : null;
  const ig49 = getNodeCode(wf49, 'Init with Guards');
  const ig50 = wf50 ? getNodeCode(wf50, 'Init with Guards') : null;
  const igL2 = wfLayer2 ? getNodeCode(wfLayer2, 'Init with Guards') : null;
  const pb49 = getNodeCode(wf49, 'Panel Build');
  const pbL2 = wfLayer2 ? getNodeCode(wfLayer2, 'Panel Build') : null;
  const sl49 = getNodeCode(wf49, 'Shared Library');
  const slL2 = wfLayer2 ? getNodeCode(wfLayer2, 'Shared Library') : null;
  const lib49 = splitLib(sl49).lines;
  const libL2 = slL2 ? splitLib(slL2).lines : [];

  const constantComparisons = [];

  const intakePairs = [
    ['REV50_TEXTAUTH', 'TEXTAUTH', null],
    ['REV50_LAYER', 'LAYER', null],
    ['REV50_PROVE9', '__PROVE9', null],
    ['REV50_ORACLE9', '__ORACLE9', null],
    ['REV50_DEF_BURDEN', 'DEF_BURDEN', null],
    ['REV50_CH_BURDEN', 'CH_BURDEN', null],
    ['REV50_TEXTCORR', 'TEXTCORR', null],
    ['REV50_GUARDHOLD', 'GUARDHOLD', null],
    ['REV50_TEXTPROOF', 'TEXTPROOF', null],
    ['REV50_OCB1', '__OCB1', null],
    ['REV50_ORACLE_R41', '__ORACLE_R41', null],
    ['REV50_DEF_R22', '__DEF_R22', null],
    ['REV50_PROVE', 'PROVE', null],
    ['REV50_BARRED', '__BARRED', null, 'ig'],
    ['REV50_DD_DISCIPLINE', 'DD', null, 'd1'],
  ];

  const APPROVED_SUPERSET_SYMS = new Set(['REV50_GUARDHOLD', 'REV50_DEF_R22']);

  for (const row of intakePairs) {
    const [tsName, n8nName, anchor, srcKey] = row;
    const src49 = srcKey === 'd1' ? d149 : ig49;
    const src50 = srcKey === 'd1' ? d150 : ig50;
    const srcL2 = srcKey === 'd1' ? null : igL2;
    const tsVal = extractTsStringConst(intakeTs, tsName);
    const n49Val = n8nName ? extractJsStringConst(src49, n8nName) : extractJsStringByAnchor(src49, anchor);
    const n50Val = src50
      ? (n8nName ? extractJsStringConst(src50, n8nName) : extractJsStringByAnchor(src50, anchor))
      : null;
    const nL2Val = srcL2 && n8nName ? extractJsStringConst(srcL2, n8nName) : null;
    const eq49 = tsVal !== null && n49Val !== null && tsVal === n49Val;
    const eq49AsciiDash = !eq49 && tsVal !== null && n49Val !== null && normDashAscii(tsVal) === normDashAscii(n49Val);
    const eq50 = tsVal !== null && n50Val !== null && tsVal === n50Val;
    const eqL2 = tsVal !== null && nL2Val !== null && tsVal === nL2Val;
    const supersetOk =
      APPROVED_SUPERSET_SYMS.has(tsName) &&
      tsVal !== null &&
      n49Val !== null &&
      isStrictApprovedSuperset(tsVal, n49Val, tsName) &&
      (!n50Val || isStrictApprovedSuperset(tsVal, n50Val, tsName));
    constantComparisons.push({
      scope: 'intake_prompts.ts',
      ts_symbol: tsName,
      n8n_symbol: `${srcKey === 'd1' ? 'D1 Build' : 'Init with Guards'}::${n8nName || 'DEFENSE_DISCIPLINE'}`,
      ts_len: tsVal ? tsVal.length : -1,
      rev49_len: n49Val ? n49Val.length : -1,
      rev50_len: n50Val ? n50Val.length : -1,
      layer2_len: nL2Val ? nL2Val.length : -1,
      eq_rev49: eq49,
      eq_rev50: eq50,
      eq_layer2: eqL2,
      status: eq49
        ? 'EXACT_REV49'
        : eq49AsciiDash
          ? 'EXACT_REV49_ASCII_DASH'
          : eqL2
            ? 'EXACT_LAYER2_APPROVED'
            : eq50
              ? 'EXACT_REV50_DELTA'
              : supersetOk
                ? 'APPROVED_SUPERSET'
                : tsVal === null || n49Val === null
                  ? 'EXTRACT_MISS'
                  : 'DRIFT',
    });
  }

  // Panel Build & Shared Library constants
  const panelPairs = [
    {
      tsName: 'PANEL_METHOD_TOP',
      n8nLabel: 'Panel Build::__METHOD_TOP',
      n8nVal: extractJsStringConst(pb49, '__METHOD_TOP'),
      n8nL2Val: pbL2 ? extractJsStringConst(pbL2, '__METHOD_TOP') : null,
    },
    {
      tsName: 'JUDGE_ENFORCER_SYS',
      n8nLabel: 'Shared Library LIB[3191]',
      n8nVal: extractJsStringConst(lib49[3191] || '', 'SYS'),
      n8nL2Val: libL2.length ? extractJsStringConst(libL2[3191] || '', 'SYS') : null,
    },
    {
      tsName: 'ENFORCER_FOLLOWUP_SYS',
      n8nLabel: 'Shared Library LIB[3234]',
      n8nVal: extractJsStringConst(lib49[3234] || '', 'SYS'),
      n8nL2Val: libL2.length ? extractJsStringConst(libL2[3234] || '', 'SYS') : null,
    },
    {
      tsName: 'JUDGE_ENFORCER_JAGR',
      n8nLabel: 'Shared Library LIB[2962]',
      n8nVal: extractJsStringConst(lib49[2962] || '', '__JAGR'),
      n8nL2Val: libL2.length ? extractJsStringConst(libL2[2962] || '', '__JAGR') : null,
    },
  ];

  for (const p of panelPairs) {
    const tsVal = extractTsStringConst(panelTs, p.tsName);
    const eq49 = tsVal !== null && p.n8nVal !== null && tsVal === p.n8nVal;
    const eqL2 = tsVal !== null && p.n8nL2Val !== null && tsVal === p.n8nL2Val;
    constantComparisons.push({
      scope: 'panel_prompts.ts',
      ts_symbol: p.tsName,
      n8n_symbol: p.n8nLabel,
      ts_len: tsVal ? tsVal.length : -1,
      rev49_len: p.n8nVal ? p.n8nVal.length : -1,
      rev50_len: -1,
      layer2_len: p.n8nL2Val ? p.n8nL2Val.length : -1,
      eq_rev49: eq49,
      eq_rev50: false,
      eq_layer2: eqL2,
      status: eq49 ? 'EXACT_REV49' : eqL2 ? 'EXACT_LAYER2_APPROVED' : (tsVal === null || p.n8nVal === null ? 'EXTRACT_MISS' : 'DRIFT'),
    });
  }

  // Old Commitment 12 / 16(3) wording leftover scan across TS runtime AND Layer 2 n8n candidate
  const OLD_L2_COMMITMENT_PATS = [
    /never replaces the KJV/i,
    /Where a lexicon gloss differs from how the King James text renders the word/i,
    /King James text governs/i,
  ];
  const oldC12C16Leftovers = [];
  for (const f of walkTsFiles(TS_ROOT)) {
    const src = fs.readFileSync(f.full, 'utf8');
    for (const pat of OLD_L2_COMMITMENT_PATS) {
      if (pat.test(src)) oldC12C16Leftovers.push(`ts:${f.rel}:${pat.source}`);
    }
  }
  if (wfLayer2) {
    for (const n of wfLayer2.nodes || []) {
      const raw = JSON.stringify(n);
      for (const pat of OLD_L2_COMMITMENT_PATS) {
        if (pat.test(raw)) oldC12C16Leftovers.push(`n8n_layer2:${n.name}:${pat.source}`);
      }
    }
  }

  // Panel Build SYS vs user placement & synthesis exclusion check
  const buildNeutralIdx = panelTs.indexOf('export function buildNeutralPanelJudgeMessages');
  const buildNeutralSlice = buildNeutralIdx >= 0 ? panelTs.slice(buildNeutralIdx, buildNeutralIdx + 6000) : '';
  const panelPlacement = {
    synthesis_excluded_from_judge_user: !/POST-DEBATE ANALYSIS/.test(buildNeutralSlice),
    l2chk_present_in_panel_prompts: /\bL2 WORD CHECK\b|\bl2chk/i.test(panelTs),
    precheck_in_sys: /sysParts|sys\s*\+=|let\s+sys[\s\S]{0,3000}preCheckBlock/.test(buildNeutralSlice) &&
      !/userParts\.push\([\s\S]{0,120}preCheckBlock/.test(buildNeutralSlice),
    ledger_in_sys: !/userParts\.push\([\s\S]{0,120}(pressedWitnessLedger|grantsListsBlock)/.test(buildNeutralSlice),
    jfl_wired_in_stages_panel: /jflBlock\s*:/.test(stagesPanelTs),
    draft_rulebook_patches_present: /CONTESTED EXCLUSIVITY/.test(panelTs) && /LINK ROUND LET STAND/.test(panelTs),
  };

  // Unreplaced {{TOKEN}} placeholder gate across prompts/*.ts
  const promptDir = path.join(TS_ROOT, 'prompts');
  const placeholderFindings = [];
  const allRuntimeSrc = walkTsFiles(TS_ROOT).map(f => fs.readFileSync(f.full, 'utf8')).join('\n');
  for (const fname of fs.readdirSync(promptDir).filter(x => x.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(promptDir, fname), 'utf8');
    const tokens = new Set([...src.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)].map(m => m[1]));
    for (const tok of tokens) {
      const replaced =
        allRuntimeSrc.includes(`replaceAll('{{${tok}}}'`) ||
        allRuntimeSrc.includes(`replaceAll("{{${tok}}}"`) ||
        allRuntimeSrc.includes(`replace('{{${tok}}}'`) ||
        allRuntimeSrc.includes(`replace("{{${tok}}}"`) ||
        new RegExp(`replace\\(\\s*/\\\\?\\{\\\\?\\{${tok}\\\\?\\}\\\\?\\}/`).test(allRuntimeSrc) ||
        new RegExp(`\\{\\{${tok}\\}\\}['"]\\s*:`).test(allRuntimeSrc);
      if (!replaced) {
        placeholderFindings.push({ file: `prompts/${fname}`, token: `{{${tok}}}` });
      }
    }
  }

  // Raw em-dash (U+2014) / en-dash (U+2013) scan in prompts/*.ts (only inside non-comment string templates)
  // Note: n8n regexes occasionally include [\u2014\u2013] in char classes for parsing model output; flag raw prompt prose occurrences.
  const dashFindings = [];
  for (const fname of fs.readdirSync(promptDir).filter(x => x.endsWith('.ts'))) {
    const lines = fs.readFileSync(path.join(promptDir, fname), 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (line.includes('\u2014') || line.includes('\u2013')) {
        dashFindings.push({
          file: `prompts/${fname}`,
          line: idx + 1,
          has_em: line.includes('\u2014'),
          has_en: line.includes('\u2013'),
          snippet: line.trim().slice(0, 100),
        });
      }
    });
  }

  return {
    constants: constantComparisons,
    panel_placement: panelPlacement,
    unreplaced_placeholders: placeholderFindings,
    raw_dashes_in_prompts: dashFindings,
    old_c12_c16_leftovers: oldC12C16Leftovers,
  };
}

// ============================================================================
// CHECK 3: PIPELINE STAGE & SUBSYSTEM CAPABILITY PARITY
// ============================================================================

function runPipelineParityCheck(wf49, wfChild27, wfEarly42) {
  const readRel = rel => {
    const p = path.join(TS_ROOT, rel);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  };

  const runnerTs = readRel('orchestrator/runner.ts');
  const stagesRoundsTs = readRel('orchestrator/stages_rounds.ts');
  const stagesPanelTs = readRel('orchestrator/stages_panel.ts');
  const stagesPersistTs = readRel('orchestrator/stages_persist.ts');
  const transportsTs = readRel('orchestrator/transports.ts');
  const adapterTs = readRel('schemas/provider_adapter.ts');
  const scorePanelTs = readRel('handlers/score_panel.ts');
  const callCostsTs = readRel('handlers/call_costs.ts');
  const panelAuditTs = readRel('core/panel_cure_audit.ts');
  const panelPipelineTs = readRel('core/panel_pipeline.ts');
  const panelArtifactsTs = readRel('core/panel_artifacts.ts');
  const gateTs = readRel('core/gate.ts');
  const allCoreAndOrch = [
    runnerTs, stagesRoundsTs, stagesPanelTs, stagesPersistTs,
    panelAuditTs, panelPipelineTs, panelArtifactsTs, gateTs,
  ].join('\n');

  // Verify n8n stage baselines exist in snapshots
  const n8nHasQR = Boolean(getNodeCode(wf49, 'QR Ask Build'));
  const n8nHasJudgeContradiction = Boolean(getNodeCode(wf49, 'Judge Contradiction Build'));
  const n8nHasLateGate = Boolean(getNodeCode(wf49, 'Late Gate Build'));
  const n8nHasSecondAltCap3 = /__CAP\s*=\s*3/.test(getNodeCode(wf49, 'Second Alternate?') || '');
  const n8nHasEarlyAlt = Boolean(wfEarly42 && (wfEarly42.nodes || []).length > 0);
  const n8nHasChild27 = Boolean(wfChild27 && (wfChild27.nodes || []).length > 0);

  // Check JUDGE_CONTRADICTION ordering vs PANEL_CURING in runner.ts
  const idxJC = runnerTs.indexOf('JUDGE_CONTRADICTION');
  const idxCure = runnerTs.indexOf('PANEL_CURING');
  const jcBeforeCure = idxJC >= 0 && idxCure >= 0 && idxJC < idxCure;

  const checks = [
    // Wave 1 targets
    {
      id: 'W1_C3G_C4G_WIRED',
      wave: 1,
      n8n_baseline: 'Main Rev 49 C3G/C4G Guard Check + Retry',
      pass: /c3g|c4g|runDebaterGuardCheck|debaterGuard/i.test(stagesRoundsTs),
      detail: 'C3G/C4G debater guard check & single retry wired in orchestrator/stages_rounds.ts',
    },
    {
      id: 'W1_L2CHK_GENERATED',
      wave: 1,
      n8n_baseline: 'Main Rev 49 Quote Report -> L2CHK',
      pass: /l2chk|buildL2|quoteReport/i.test(stagesRoundsTs + '\n' + panelArtifactsTs),
      detail: 'Automated L2 word check block (L2CHK) built from Quote Report',
    },
    {
      id: 'W1_PARTIAL_VERDICT_SCORING',
      wave: 1,
      n8n_baseline: 'Main Rev 49 Score Panel PARTIAL verdict handling',
      pass: /['"]PARTIAL['"]/.test(scorePanelTs),
      detail: 'PARTIAL panel verdict explicitly handled in handlers/score_panel.ts',
    },
    {
      id: 'W1_HTTP200_ERROR_BODY_CHECK',
      wave: 1,
      n8n_baseline: 'Direct LLM Call Rev 49 HTTP 200 {error} guard + 3x retry',
      pass: /parsed\.error|data\.error|json\.error/.test(transportsTs) && /5000|retry/i.test(transportsTs),
      detail: 'HTTP 200 JSON {error} body rejection and 3x transient retry in orchestrator/transports.ts',
    },
    {
      id: 'W1_GEMINI_4HOP_SUM',
      wave: 1,
      n8n_baseline: 'Main Rev 49 4-hop Gemini token/cost accumulation (+=)',
      pass: /\+=\s*(?:Number\()?(?:usage|u)\./.test(adapterTs) || /candidatesTokenCount[\s\S]{0,600}\+=/.test(adapterTs),
      detail: 'Gemini multi-turn/4-hop token accumulation uses += sum in schemas/provider_adapter.ts',
    },
    {
      id: 'W1_PERSIST_NO_TRUNCATE_JUDGES_SENT',
      wave: 1,
      n8n_baseline: 'Main Rev 49 Record Debate full What the judges were sent',
      pass: !/judges.*slice\s*\(\s*0\s*,\s*1500\s*\)|slice\s*\(\s*0\s*,\s*1500\s*\)/.test(stagesPersistTs),
      detail: 'What the judges were sent not truncated at 1500 chars in orchestrator/stages_persist.ts',
    },
    {
      id: 'W1_CALL_COSTS_NONZERO',
      wave: 1,
      n8n_baseline: 'Main Rev 49 Call Costs total_cost_usd pricing',
      pass: !/total_cost_usd:\s*0\b/.test(callCostsTs),
      detail: 'handlers/call_costs.ts computes real total_cost_usd (no hardcoded 0)',
    },
    // Wave 2 targets
    {
      id: 'W2_PANEL_L2CHK_WIRED',
      wave: 2,
      n8n_baseline: 'Main Rev 49 Panel Build L2CHK injection into SYS',
      pass: /l2chk/i.test(stagesPanelTs),
      detail: 'L2CHK injected into Panel Build SYS in orchestrator/stages_panel.ts',
    },
    {
      id: 'W2_PANEL_INLINE_ANNOTATIONS',
      wave: 2,
      n8n_baseline: 'Main Rev 49 __CLN, LRF.note, C4P/C4X/__REV, lxxScan',
      pass: /lxxScan|LXX_RX/.test(allCoreAndOrch) && /COUNT LIST NOTE|__CLN|buildCountListNote/.test(allCoreAndOrch),
      detail: 'Panel Build inline annotations (__CLN, LRF.note, C4P/C4X/__REV, lxxScan) implemented',
    },
    {
      id: 'W2_K_LYR_PKGLAY',
      wave: 2,
      n8n_baseline: 'Shared Library LIB[3497] pkgLAY (K-LYR + E-LAY)',
      pass: /STANDS-L1/.test(allCoreAndOrch) && /ADVERSE-COL/.test(allCoreAndOrch) && /ADVERSE-AC/.test(allCoreAndOrch),
      detail: 'K-LYR / pkgLAY (STANDS-L1, ADVERSE-COL, ADVERSE-AC, ADVERSE-PREM, KEYSTONE, RESULT) implemented',
    },
    {
      id: 'W2_K_SU_SENTENCE_UNITS_WIRED',
      wave: 2,
      n8n_baseline: 'Shared Library LIB[pkgMLS] mlsUnit -> sentenceUnits',
      pass: /sentenceUnits\s*:/.test(stagesPanelTs),
      detail: 'sentenceUnits computed from KJV rows and passed to audit opts in orchestrator/stages_panel.ts',
    },
    {
      id: 'W2_KN_KS_KS2_KS3_PKGK7',
      wave: 2,
      n8n_baseline: 'Shared Library K-N, K-S, K-S2, K-S3, pkgKG7',
      pass: /['"]K-N['"]/.test(allCoreAndOrch) && /['"]K-S['"]/.test(allCoreAndOrch) && /pkgKG7|k7cc2024|CORRECTED COUNT/.test(allCoreAndOrch),
      detail: 'K-N, K-S, K-S2, full K-S3, and pkgKG7 rules implemented in cure audit',
    },
    {
      id: 'W2_FULL_CURE_CHECK',
      wave: 2,
      n8n_baseline: 'Shared Library LIB[701..1311] cureVerdicts + cureRecompute + cureRewrite',
      pass: /evaluateCureReplySubstance|cureVerdicts|cureRecompute|cureRewrite/.test(panelPipelineTs + '\n' + panelAuditTs) &&
        !/\/\\bCURED\\b\|\\bRETRACT\|\\bCHANGE TO\/i/.test(panelPipelineTs),
      detail: 'Full per-rule Cure Check engine replaces naive regex in core/panel_pipeline.ts',
    },
    {
      id: 'W2_JUDGE_CONTRADICTION_ORDER',
      wave: 2,
      n8n_baseline: `Main Rev 49 Judge Contradiction before Panel Cure (n8n=${n8nHasJudgeContradiction})`,
      pass: jcBeforeCure,
      detail: 'JUDGE_CONTRADICTION stage runs BEFORE PANEL_CURING and ENFORCERS in orchestrator/runner.ts',
    },
    {
      id: 'W2_LATE_GATE',
      wave: 2,
      n8n_baseline: `Main Rev 49 Late Gate Build (n8n=${n8nHasLateGate})`,
      pass: /LATE_GATE|stageLateGate|runLateGateEvaluate/.test(runnerTs + '\n' + stagesPanelTs) &&
        (/\.late\b/.test(panelPipelineTs) || /late_gate_items|lateGateItems/.test(stagesPanelTs)),
      detail: 'LATE_GATE stage wired in runner.ts / stages_panel.ts consuming evalRes.late',
    },
    {
      id: 'W2_ENFORCER_RETRY_RESEND_SPLIT_FAILOVER',
      wave: 2,
      n8n_baseline: 'Main Rev 49 Enforcer Batch Split/Primer + Retry + Resend (pkgES2) + Backup Enforcer2',
      pass: /pkgES2|enforcerResend|resendDisagree/i.test(allCoreAndOrch) && /enforcer2|backupEnforcer/i.test(allCoreAndOrch),
      detail: 'Judge Enforcer batch primer/split, retry, second-sample resend (pkgES2), and backup enforcer failover',
    },
    {
      id: 'W2_SCK624_ECW_EOOR_ECHAIN_KRECHK',
      wave: 2,
      n8n_baseline: 'Shared Library SCK624, ECW, E-OOR, E-CHAIN, K-RECHK',
      pass: /SCK624|sckEval|E-SCK/.test(allCoreAndOrch) &&
        /CARRIED BY|ECW/.test(allCoreAndOrch) &&
        /E-OOR/.test(allCoreAndOrch) &&
        /E-CHAIN/.test(allCoreAndOrch) &&
        /K-RECHK/.test(allCoreAndOrch),
      detail: 'SCK624, ECW, E-OOR, E-CHAIN, and K-RECHK rules implemented',
    },
    {
      id: 'W2_QUESTION_ROUND',
      wave: 2,
      n8n_baseline: `Main Rev 49 Question Round 36 nodes (n8n=${n8nHasQR})`,
      pass: /odv1_record_question_round|qrAskBuild|buildQrAsk/i.test(allCoreAndOrch + '\n' + readRel('core/qr_and_contradiction.ts')),
      detail: 'Question Round (QR) full implementation (not no-op stub) integrated into orchestrator',
    },
    {
      id: 'W2_EARLY_ALTERNATE',
      wave: 2,
      n8n_baseline: `Early Alternate SX4ZWtgHNs96uBOo Rev 42 (n8n=${n8nHasEarlyAlt})`,
      pass: /EARLY_ALTERNATE|earlyAlternate|record_early_alternate/.test(runnerTs + '\n' + stagesPanelTs),
      detail: 'Early Alternate speculative execution wired into orchestrator',
    },
    {
      id: 'W2_ALTERNATE_PASS_3',
      wave: 2,
      n8n_baseline: `Main Rev 49 Second Alternate? __CAP=3 + Child Rev 27 (n8n=${n8nHasSecondAltCap3 && n8nHasChild27})`,
      pass: /ALTERNATE_PASS_3|maxAltPasses\s*=\s*3|altPassCount\s*<\s*3|__CAP\s*=\s*3/.test(runnerTs + '\n' + stagesPanelTs),
      detail: 'Pass 3 alternate loop (__CAP=3, 1 retry on non-length failure) wired into orchestrator',
    },
  ];

  return {
    passed: checks.filter(c => c.pass).length,
    total: checks.length,
    wave1_passed: checks.filter(c => c.wave === 1 && c.pass).length,
    wave1_total: checks.filter(c => c.wave === 1).length,
    wave2_passed: checks.filter(c => c.wave === 2 && c.pass).length,
    wave2_total: checks.filter(c => c.wave === 2).length,
    checks,
  };
}

// ============================================================================
// CHECK 4: GOVERNANCE INVARIANTS (04.0 NO REASONING FIELD + RULINGS 382/383)
// ============================================================================

function runGovernanceCheck(tsFiles) {
  const reasoningViolations = [];
  const forbiddenRe = /\b(reasoning_effort|thinkingConfig|thinking_budget|include_thoughts)\b\s*[:=]/;
  const allowFiles = new Set(['orchestrator/transports.ts', 'core/guard_rules.ts']);

  for (const f of tsFiles) {
    if (allowFiles.has(f.rel)) continue;
    const lines = fs.readFileSync(f.full, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
      if (forbiddenRe.test(line)) {
        reasoningViolations.push({ file: f.rel, line: idx + 1, snippet: line.trim().slice(0, 120) });
      }
    });
  }

  // Rulings 382/383 isolation: challenger plain csys and panel_prompts.ts must never contain ACTIVE DRIFT GUARDS or HELD CONCLUSIONS corpus injection
  const panelPromptsTs = fs.readFileSync(path.join(TS_ROOT, 'prompts', 'panel_prompts.ts'), 'utf8');
  const intakePromptsTs = fs.readFileSync(path.join(TS_ROOT, 'prompts', 'intake_prompts.ts'), 'utf8');
  const ruling382Violations = [];
  if (/ACTIVE DRIFT GUARDS|HELD CONCLUSIONS \(LIVE RECORD/.test(panelPromptsTs)) {
    ruling382Violations.push('prompts/panel_prompts.ts contains private Oracle arsenal header');
  }
  // Check buildInitPrompts does not attach guardsText/conclusionsText to plain side
  const plainBranchLeak = /challengerProfile\s*===\s*'plain'[\s\S]{0,400}(guardsText|conclusionsText)/.test(intakePromptsTs);
  if (plainBranchLeak) {
    ruling382Violations.push('prompts/intake_prompts.ts leaks guardsText/conclusionsText into plain challenger branch');
  }

  return {
    no_reasoning_field_ok: reasoningViolations.length === 0,
    reasoning_violations: reasoningViolations,
    rulings_382_383_ok: ruling382Violations.length === 0,
    ruling_382_383_violations: ruling382Violations,
  };
}

// ============================================================================
// CHECK 5: MIRROR PARITY (supabase/functions/debate-engine-ts vs vercel-dashboard/engine)
// ============================================================================

function runMirrorCheck() {
  const srcFiles = walkTsFiles(TS_ROOT);
  const dstFiles = walkTsFiles(MIRROR_ROOT);
  const srcMap = new Map(srcFiles.map(f => [f.rel, f.full]));
  const dstMap = new Map(dstFiles.map(f => [f.rel, f.full]));

  const missingInMirror = [];
  const extraInMirror = [];
  const contentDiffs = [];

  for (const [rel, full] of srcMap.entries()) {
    if (!dstMap.has(rel)) {
      missingInMirror.push(rel);
      continue;
    }
    const a = fs.readFileSync(full, 'utf8');
    const b = fs.readFileSync(dstMap.get(rel), 'utf8');
    if (a !== b) {
      contentDiffs.push({ file: rel, src_bytes: Buffer.byteLength(a), mirror_bytes: Buffer.byteLength(b) });
    }
  }
  for (const rel of dstMap.keys()) {
    if (!srcMap.has(rel)) extraInMirror.push(rel);
  }

  return {
    in_sync: missingInMirror.length === 0 && extraInMirror.length === 0 && contentDiffs.length === 0,
    src_count: srcFiles.length,
    mirror_count: dstFiles.length,
    missing_in_mirror: missingInMirror,
    extra_in_mirror: extraInMirror,
    content_diffs: contentDiffs,
  };
}

// ============================================================================
// MAIN
// ============================================================================

function main() {
  const wf49 = loadWorkflowJson(REV49_PATH);
  if (!wf49) {
    console.error(`FATAL: Missing Rev 49 readback snapshot at ${REV49_PATH}`);
    process.exit(2);
  }
  const wf50 = loadWorkflowJson(REV50_PATH);
  const wfLayer2 = loadWorkflowJson(LAYER2_PATH);
  const wfChild27 = loadWorkflowJson(CHILD27_PATH);
  const wfEarly42 = loadWorkflowJson(EARLY42_PATH);

  const tsFiles = walkTsFiles(TS_ROOT);
  const deadExports = runDeadExportGate(tsFiles);
  const promptParity = runPromptParityCheck(wf49, wf50, wfLayer2);
  const pipelineParity = runPipelineParityCheck(wf49, wfChild27, wfEarly42);
  const governance = runGovernanceCheck(tsFiles);
  const mirror = runMirrorCheck();

  const promptDrifts = promptParity.constants.filter(c => c.status === 'DRIFT' || c.status === 'EXTRACT_MISS');
  const placementFails = Object.entries(promptParity.panel_placement).filter(([, ok]) => !ok).map(([k]) => k);

  const overallPass =
    deadExports.dead_zero_callers_count === 0 &&
    promptDrifts.length === 0 &&
    placementFails.length === 0 &&
    promptParity.unreplaced_placeholders.length === 0 &&
    promptParity.old_c12_c16_leftovers.length === 0 &&
    pipelineParity.passed === pipelineParity.total &&
    governance.no_reasoning_field_ok &&
    governance.rulings_382_383_ok &&
    (!STRICT_MIRROR || mirror.in_sync);

  const report = {
    tool: 'verify_n8n_ts_parity.mjs',
    baselines: {
      main_rev49: path.relative(ROOT, REV49_PATH).replace(/\\/g, '/'),
      main_rev50_candidate: wf50 ? path.relative(ROOT, REV50_PATH).replace(/\\/g, '/') : null,
      child_rev27: wfChild27 ? path.relative(ROOT, CHILD27_PATH).replace(/\\/g, '/') : null,
      early_alt_rev42: wfEarly42 ? path.relative(ROOT, EARLY42_PATH).replace(/\\/g, '/') : null,
      ts_runtime_files: tsFiles.length,
    },
    summary: {
      overall_strict_pass: overallPass,
      dead_zero_callers: deadExports.dead_zero_callers_count,
      http_handler_only: deadExports.http_handler_only_count,
      orchestrator_reachable: deadExports.orchestrator_reachable_count,
      prompt_constant_drifts: promptDrifts.length,
      panel_placement_fails: placementFails.length,
      unreplaced_placeholders: promptParity.unreplaced_placeholders.length,
      raw_dashes_in_prompts: promptParity.raw_dashes_in_prompts.length,
      pipeline_checks_passed: `${pipelineParity.passed}/${pipelineParity.total}`,
      wave1_checks: `${pipelineParity.wave1_passed}/${pipelineParity.wave1_total}`,
      wave2_checks: `${pipelineParity.wave2_passed}/${pipelineParity.wave2_total}`,
      governance_04_0_ok: governance.no_reasoning_field_ok,
      governance_382_383_ok: governance.rulings_382_383_ok,
      mirror_in_sync: mirror.in_sync,
    },
    dead_exports: deadExports,
    prompt_parity: promptParity,
    pipeline_parity: pipelineParity,
    governance,
    mirror,
  };

  if (JSON_MODE) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== n8n Rev 49/50 vs TypeScript Parity Verification Report ===');
    console.log(`Runtime TS files scanned: ${tsFiles.length}`);
    console.log('');
    console.log('1. STATIC DEAD-EXPORT GATE (core/* + handlers/*):');
    console.log(`   - Total value exports scanned:   ${deadExports.total_scanned_exports}`);
    console.log(`   - Orchestrator-reachable:        ${deadExports.orchestrator_reachable_count}`);
    console.log(`   - HTTP-handler-only (not orch):  ${deadExports.http_handler_only_count}`);
    console.log(`   - DEAD (0 runtime callers):      ${deadExports.dead_zero_callers_count}`);
    if (deadExports.dead_zero_callers.length > 0) {
      const byFile = new Map();
      for (const d of deadExports.dead_zero_callers) {
        if (!byFile.has(d.file)) byFile.set(d.file, []);
        byFile.get(d.file).push(d.symbol);
      }
      for (const [file, syms] of byFile.entries()) {
        console.log(`     [DEAD] ${file} (${syms.length}): ${syms.join(', ')}`);
      }
    }
    console.log('');
    console.log('2. PROMPT & CONSTANT PARITY:');
    for (const c of promptParity.constants) {
      console.log(`   - [${c.status}] ${c.scope}::${c.ts_symbol} (ts=${c.ts_len}c, rev49=${c.rev49_len}c${c.rev50_len >= 0 ? `, rev50=${c.rev50_len}c` : ''}${c.layer2_len >= 0 ? `, layer2=${c.layer2_len}c` : ''})`);
    }
    console.log(`   Old Commitment 12 / 16(3) wording leftovers (TS + n8n Layer 2 candidate): ${promptParity.old_c12_c16_leftovers.length}`);
    for (const lo of promptParity.old_c12_c16_leftovers) {
      console.log(`     [FAIL] ${lo}`);
    }
    console.log('   Panel Build SYS vs user placement:');
    for (const [k, ok] of Object.entries(promptParity.panel_placement)) {
      console.log(`   - [${ok ? 'PASS' : 'FAIL'}] ${k}`);
    }
    console.log(`   Unreplaced {{TOKEN}} placeholders: ${promptParity.unreplaced_placeholders.length}`);
    for (const p of promptParity.unreplaced_placeholders) {
      console.log(`     [FAIL] ${p.file}: ${p.token}`);
    }
    console.log(`   Raw em/en dashes in prompts/*.ts:  ${promptParity.raw_dashes_in_prompts.length}`);
    for (const d of promptParity.raw_dashes_in_prompts) {
      console.log(`     [FAIL] ${d.file}:${d.line} -> ${d.snippet}`);
    }
    console.log('');
    console.log(`3. PIPELINE STAGE & RULE CAPABILITY PARITY (${pipelineParity.passed}/${pipelineParity.total}; Wave 1: ${pipelineParity.wave1_passed}/${pipelineParity.wave1_total}, Wave 2: ${pipelineParity.wave2_passed}/${pipelineParity.wave2_total}):`);
    for (const c of pipelineParity.checks) {
      console.log(`   - [${c.pass ? 'PASS' : 'FAIL'}] (W${c.wave}) ${c.id}: ${c.detail}`);
    }
    console.log('');
    console.log('4. GOVERNANCE INVARIANTS:');
    console.log(`   - [${governance.no_reasoning_field_ok ? 'PASS' : 'FAIL'}] 04.0 NO REASONING FIELD (${governance.reasoning_violations.length} violations)`);
    console.log(`   - [${governance.rulings_382_383_ok ? 'PASS' : 'FAIL'}] Rulings 382/383 corpus isolation (${governance.ruling_382_383_violations.length} violations)`);
    console.log('');
    console.log('5. MIRROR PARITY (supabase/functions/debate-engine-ts vs vercel-dashboard/engine):');
    console.log(`   - [${mirror.in_sync ? 'IN_SYNC' : 'DRIFT_HELD'}] src=${mirror.src_count} files, mirror=${mirror.mirror_count} files, missing=${mirror.missing_in_mirror.length}, extra=${mirror.extra_in_mirror.length}, diffs=${mirror.content_diffs.length}`);
    console.log('');
    console.log(`OVERALL STRICT PARITY: ${overallPass ? 'PASS' : 'FAIL'}`);
  }

  if (STRICT && !overallPass) process.exit(1);
}

main();
