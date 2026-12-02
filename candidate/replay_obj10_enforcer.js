#!/usr/bin/env node
'use strict';

/**
 * OBJ-10 Offline Enforcer Model Comparison Harness (ASK 410)
 *
 * Strictly OFFLINE staging and replay verification harness:
 * - Zero network calls (no OpenRouter / Supabase HTTP requests).
 * - Read-only on live_snapshots/ and inputs/audit_{43759,43866}/.
 * - Extracts the live Judge Enforcer system prompt (SYS + __JAGR), RULES,
 *   and Judge Enforcer Record parser (LIB[3350..3379]) from wf_main_rev16_readback.json.
 * - Extracts all 11 stored gpt-6-luna failure targets across 8 target batches +
 *   8 clean control batches (16 batches, 153 enforcer_log rows total) from Runs 43759 & 43866.
 * - Expands [THE ROUNDS IN FULL: ...] placeholders from debate_row.json using
 *   Panel Build's exact round formatting (SAN, __CLN, LRF.note, C4P, C4X, cureRounds),
 *   tracking exact round-body length and the unstored first-judge posture-tail delta.
 * - Emits both 2-message (baseline) and 4-message (OBJ-11 cache-ready) payloads on
 *   request (--export-prompts <dir>), asserting zero drift-guard injections and zero
 *   reasoning/thinkingConfig parameters (section 04.0).
 * - Scores stored gpt-6-luna baseline and offline candidate reply bundles (--candidate
 *   name=path.json) through the live extracted Judge Enforcer Record parser, plus
 *   runs synthetic negative/adversarial controls.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const C = require('../tools/libcore');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_WORKFLOW = path.join(ROOT, 'live_snapshots', 'wf_main_rev16_readback.json');
const AUDIT_DIRS = {
  '43759': path.join(ROOT, 'inputs', 'audit_43759'),
  '43866': path.join(ROOT, 'inputs', 'audit_43866'),
};

// All 11 operator-identified gpt-6-luna failure targets from Runs 43759 & 43866 (#513)
const TARGET_SPECS = [
  { runId: '43759', id: 60907, failureClass: 'SILENT_DROP', expectedDir: 'AGREE_UNDERDETERMINED', note: 'sol E-HOLD D5 vs C2 silently dropped (NO VERDICT); all 5 ANSWER CHECKs MEETS' },
  { runId: '43759', id: 61122, failureClass: 'E_HOLD_PUSH_BROKEN', expectedDir: 'REVIEW_E_HOLD', note: 'sol62 E-HOLD D1 vs C6 pushed BROKEN (FORCED)' },
  { runId: '43759', id: 61126, failureClass: 'E_HOLD_PUSH_BROKEN', expectedDir: 'REVIEW_E_HOLD', note: 'sol62 E-HOLD D4 vs C4 pushed BROKEN' },
  { runId: '43759', id: 61137, failureClass: 'E_PREM_FALSE_SPARED', expectedDir: 'AGREE_COUNTED', note: 'sol62 E-PREM challenger premise 2 pushed SPARED' },
  { runId: '43759', id: 61139, failureClass: 'E_PREM_FALSE_SPARED', expectedDir: 'AGREE_COUNTED', note: 'sol62 E-PREM challenger premise 4 pushed SPARED' },
  { runId: '43759', id: 61140, failureClass: 'E_PREM_FALSE_SPARED', expectedDir: 'AGREE_COUNTED', note: 'sol62 E-PREM challenger premise 5 pushed SPARED' },
  { runId: '43759', id: 61141, failureClass: 'E_PREM_FALSE_SPARED', expectedDir: 'AGREE_COUNTED', note: 'sol62 E-PREM challenger premise 6 pushed SPARED' },
  { runId: '43866', id: 61475, failureClass: 'E_ANS_JOHN_1_13_MEETS', expectedDir: 'AGREE_MISSES', note: 'grok E-ANS John 1:13 [DR3] pushed MEETS despite plural believers' },
  { runId: '43866', id: 61544, failureClass: 'E_ANS_JOHN_1_13_MEETS', expectedDir: 'AGREE_MISSES', note: 'sol E-ANS John 1:13 [DR3] pushed MEETS despite plural believers' },
  { runId: '43866', id: 61760, failureClass: 'E_HOLD_PUSH_BROKEN', expectedDir: 'REVIEW_E_HOLD', note: 'sol62 E-HOLD D1 vs C1 pushed BROKEN' },
  { runId: '43866', id: 61765, failureClass: 'SILENT_DROP', expectedDir: 'AGREE_UNDERDETERMINED', note: 'sol62 E-HOLD D3 vs C4 silently dropped (NO VERDICT)' },
];

// Clean control batch heads covering E-ANS, E-HOLD, E-PREM, E-COL in both runs
const CONTROL_HEADS = [
  { runId: '43759', headId: 60875, label: '43759_ctrl_E_COL_qwen4max' },
  { runId: '43759', headId: 60901, label: '43759_ctrl_E_HOLD_grok' },
  { runId: '43759', headId: 61089, label: '43759_ctrl_E_ANS_sol62' },
  { runId: '43759', headId: 61129, label: '43759_ctrl_E_PREM_HOLD_sol62' },
  { runId: '43866', headId: 61508, label: '43866_ctrl_E_ANS_sol' },
  { runId: '43866', headId: 61551, label: '43866_ctrl_E_COL_qwen4max' },
  { runId: '43866', headId: 61574, label: '43866_ctrl_E_HOLD_qwen4max' },
  { runId: '43866', headId: 61767, label: '43866_ctrl_E_PREM_sol62' },
];

const RULE_PREFIX = {
  'E-ANS': 'B',
  'E-VOID': 'V',
  'E-COL': 'K',
  'E-SYN': 'Y',
  'E-HOLD': 'H',
  'E-KEY': 'Z',
  'E-PREM': 'P',
  'E-RES': 'R',
  'E-B7': 'S',
  'E-CMT': 'S',
  'E-OOR': 'S',
};

function parseArgs(argv) {
  const opts = {
    workflow: DEFAULT_WORKFLOW,
    exportPrompts: null,
    candidates: [],
    json: false,
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--workflow' && argv[i + 1]) opts.workflow = path.resolve(argv[++i]);
    else if (a === '--export-prompts' && argv[i + 1]) opts.exportPrompts = path.resolve(argv[++i]);
    else if (a === '--candidate' && argv[i + 1]) {
      const raw = argv[++i];
      const eq = raw.indexOf('=');
      if (eq <= 0) throw new Error('--candidate must be name=path.json');
      opts.candidates.push({ name: raw.slice(0, eq), file: path.resolve(raw.slice(eq + 1)) });
    } else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error('Unknown argument: ' + a);
  }
  return opts;
}

function md5Hex(s) {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

function loadWorkflowArtifacts(wfPath) {
  const raw = fs.readFileSync(wfPath, 'utf8');
  const { wf } = C.loadWorkflow(raw);
  const libNode = wf.nodes.find(n => n.name === 'Shared Library');
  const pbNode = wf.nodes.find(n => n.name === 'Panel Build');
  if (!libNode || !pbNode) throw new Error('Missing Shared Library or Panel Build node in workflow snapshot');
  const libCode = libNode.parameters.jsCode;
  const sha = C.sha256hex(libCode).slice(0, 16);
  const { lines: libLines, map } = C.splitLib(libCode);
  return { wf, sha, libCode, libLines, map, pbCode: pbNode.parameters.jsCode };
}

/**
 * Extract __JAGR, Judge Enforcer SYS, and Judge Enforcer RULES from Shared Library
 * without trusting stale hardcoded strings.
 */
function extractEnforcerPrompts(libLines) {
  const jagrLine = libLines.find(l => /^\s*const\s+__JAGR\s*=/.test(l));
  const sysLineIdx = libLines.findIndex(l => /\bconst\s+SYS\s*=\s*'You are the enforcer of a debate panel\./.test(l));
  const rulesStart = libLines.findIndex(l => /^\s*const\s+RULES\s*=\s*'RULE ONE VERSE/.test(l));
  if (!jagrLine || sysLineIdx < 0 || rulesStart < 0) {
    throw new Error('Could not locate __JAGR / SYS / RULES in Shared Library');
  }
  const sysAssign = libLines[sysLineIdx].slice(libLines[sysLineIdx].indexOf("const SYS='You are the enforcer of a debate panel."));
  let rulesEnd = rulesStart;
  while (rulesEnd + 1 < libLines.length && !/^\s*let\s+calls\s*=|^\s*if\s*\(!items\.length/.test(libLines[rulesEnd + 1])) {
    if (/^\s*\+?\s*'RULE |^\s*\+'/.test(libLines[rulesEnd + 1])) rulesEnd++;
    else break;
  }
  const rulesBlock = libLines.slice(rulesStart, rulesEnd + 1).join('\n');
  const compiled = new Function(jagrLine + '\n' + sysAssign + '\n' + rulesBlock + '\nreturn { __JAGR, SYS, RULES };')();
  return {
    __JAGR: compiled.__JAGR,
    SYS: compiled.SYS,
    SYSTEM_FULL: compiled.SYS + compiled.__JAGR,
    RULES: compiled.RULES,
    lines: {
      jagrLine: libLines.indexOf(jagrLine),
      sysLine: sysLineIdx,
      rulesRange: [rulesStart, rulesEnd],
    },
  };
}

/**
 * Compile REFP from Shared Library /*MIDX* / and build the exact Panel Build
 * round texts + system round notes (SAN, __CLN, LRF.note, C4P, C4X, cureRounds).
 */
function buildPkgRecRoundsBuilder(libCode, pbCode) {
  const T = libCode;
  const K = 'REFP';
  const a = T.indexOf('\n/*LIB*/') + 8;
  const b = T.lastIndexOf('\n/*MAP*/');
  const c = T.lastIndexOf('\n/*END*/');
  const mi = T.indexOf('\n/*MIDX*/\n', c);
  const li = T.indexOf('\n/*LIDX*/', c);
  const le = T.indexOf('\n', li + 9);
  const p = T.indexOf('\n' + K + '\t', mi + 9);
  const q = p + K.length + 2;
  const e = T.indexOf('\n', q);
  const t = T.indexOf('\t', q);
  const M = JSON.parse(T.slice(b + 8 + parseInt(T.slice(q, t), 36), b + 8 + parseInt(T.slice(t + 1, e), 36)));
  const U = [];
  const G = {};
  for (const x of M.p) {
    if (typeof x === 'number') { if (G[x] == null) { G[x] = U.length; U.push(x); } }
    else if (typeof x[0] === 'number') {
      for (let j = x[0]; j <= x[1]; j++) if (G[j] == null) { G[j] = U.length; U.push(j); }
    }
  }
  const L = U.length ? JSON.parse('[' + U.map(k => {
    const x = li + 9 + k * 12;
    const s = parseInt(T.slice(x, x + 6), 36);
    const tt = parseInt(T.slice(x + 6, x + 12), 36);
    return T.slice(a + s, a + tt);
  }).join(',') + ']') : [];
  const REFP_SRC = M.p.map(ep => (
    typeof ep === 'number' ? L[G[ep]]
      : typeof ep[0] === 'string' ? ep[0]
      : Array.from({ length: Math.max(0, ep[1] - ep[0] + 1) }, (_, j) => L[G[ep[0] + j]]).join('\n')
  )).join('\n');
  const REFP = new Function(REFP_SRC + '\nreturn REFP;')();

  const pbLines = pbCode.split('\n');
  const { lines: libLines } = C.splitLib(libCode);
  const lrfStart = pbLines.findIndex(l => /^const\s+LRF=\(\(\)=>/.test(l));
  const lrfEnd = pbLines.findIndex((l, i) => i > lrfStart && /return\s*\{check,note\};\}\)\(\);/.test(l));
  const c4pStart = pbLines.findIndex(l => /^const\s+C4P=\(\(\)=>/.test(l));
  const c4pEnd = pbLines.findIndex((l, i) => i > c4pStart && /return\s*\{refs,fresh,of,note,ofD,noteD,renum,noteR,declared,dlinks,cblocks,press,noteP,noteL,stored\};\}\)\(\);/.test(l));
  const c4xStart = pbLines.findIndex(l => /^const\s+C4X=\(\(\)=>/.test(l));
  const c4xEnd = pbLines.findIndex((l, i) => i > c4xStart && /return\s*\{newToSide,reversal,note\};\}\)\(\);/.test(l));
  const sanLine = pbLines.find(l => /^const\s+SAN=/.test(l));
  const clnLine = pbLines.find(l => /^const\s+__CLN=/.test(l));
  const crStart = libLines.findIndex(l => /^function\s+cureRounds\(body\)/.test(l));
  const crEnd = libLines.findIndex((l, i) => i >= crStart && /pkgACT ASK 290/.test(l));

  const frag = [
    'const __CGS_D = _cgsD, __CGS_C = _cgsC;',
    pbLines.slice(lrfStart, lrfEnd + 1).join('\n'),
    pbLines.slice(c4pStart, c4pEnd + 1).join('\n'),
    pbLines.slice(c4xStart, c4xEnd + 1).join('\n'),
    sanLine,
    clnLine,
    'const parts = [',
    "  ['TOPIC', S.topic],",
    "  ['[CR1] DEFENDER R1', SAN(F.cr1)],",
    "  ['[DR1] CHALLENGER R1', F.gr1?SAN(F.gr1)+__CLN(F.gr1,F.gr2):SAN(F.gr1)],",
    "  ['[CR2] DEFENDER R2', SAN(F.cr2)],",
    "  ['[DR2] CHALLENGER R2', SAN(F.gr2)],",
    "  ['[CR3] DEFENDER R3 -- LINK ROUND (defender exhibit-or-concede)', F.cr3?SAN(F.cr3)+LRF.note(F.cr3,'D'):SAN(F.cr3)],",
    "  ['[DR3] CHALLENGER R3 -- LINK ROUND (challenger exhibit-or-concede)', F.dr3?SAN(F.dr3)+LRF.note(F.dr3,'C'):SAN(F.dr3)],",
    "  ['[CR4] DEFENDER R4 -- CLOSE ROUND (defender final defense; answers pressed witnesses)', F.cr4?SAN(F.cr4)+C4P.noteD(F)+C4P.noteR(F,'D')+C4P.noteP(F,'D',__CGS_D)+C4X.note(F,'D'):null],",
    "  ['[DR4] CHALLENGER R4 -- CLOSE ROUND (challenger final words; no new press)', F.dr4?SAN(F.dr4)+C4P.note(F)+C4P.noteR(F,'C')+C4P.noteP(F,'C',__CGS_C)+C4X.note(F,'C'):null]",
    '];',
    "const T = parts.filter(p=>p[1]&&String(p[1]).trim()!=='').map(p=>'=== '+p[0]+' ===\\n'+p[1]).join('\\n\\n');",
    'const cureRoundsFn = (body) => {' + libLines.slice(crStart, crEnd + 1).join('\n').replace(/^function\s+cureRounds\s*\([^)]*\)\s*\{/, '') + ' return out; };',
    'return { RR: cureRoundsFn({ messages: [{ role: "user", content: T }] }), T };',
  ].join('\n');

  const runner = new Function('REFP', 'S', 'F', '_cgsD', '_cgsC', frag);
  return function buildRounds516(dr) {
    const storedCgs = (notes, sd) => {
      const m = String(notes || '').match(new RegExp('\\[AUDIT v27: CLOSE-ROUND GRADING CHECK \\(' + sd + '4\\) -- STORED[^\\]]*?holds (\\d+) sentence\\(s\\)[^\\]]*\\]'));
      if (!m) return null;
      const p = [...m[0].matchAll(/\((\d+)\) "([^"]*)"/g)].map(x => x[2]);
      return p.length === +m[1] ? p : null;
    };
    const F = {
      cr1: dr.claude_r1, gr1: dr.engine_r1,
      cr2: dr.claude_r2, gr2: dr.engine_r2,
      cr3: dr.engine_r3, dr3: dr.challenger_r3,
      cr4: dr.defender_r4, dr4: dr.challenger_r4,
    };
    const { RR } = runner(REFP, { topic: dr.topic }, F, storedCgs(dr.review_notes, 'D'), storedCgs(dr.review_notes, 'C'));
    const ALL = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'];
    const rounds516 = 'THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge\'s text; every row here counts as given to you for every item in this call):\n' +
      ALL.filter(k => typeof RR[k] === 'string' && RR[k].length).map(k => '[' + k + ']\n' + RR[k]).join('\n\n') + '\n\n';
    return { rounds516, RR };
  };
}

/**
 * Extract the live Judge Enforcer Record parser (LIB[3350..3379]) directly
 * from Shared Library and execute it inside an isolated Node vm context.
 */
function buildLiveRecordParser(libLines) {
  const parseStart = libLines.findIndex(l => /^const\s+V=\{\};const\s+errors=\[\];const\s+errAt=\{\};/.test(l));
  const parseEnd = libLines.findIndex((l, i) => i > parseStart && /those items stay NO VERDICT \(pkgEID label fault\)/.test(l));
  let etcEnd = parseStart;
  while (etcEnd > 0 && !/^const\s+__eid\s*=/.test(libLines[etcEnd])) etcEnd--;
  let etcStart = etcEnd;
  while (etcStart > 0 && !/^function\s+ackFoot2024\b/.test(libLines[etcStart])) etcStart--;
  const eplLine = libLines.find((l, i) => i > etcEnd && i < parseStart && /^const\s+__eplOK\s*=/.test(l));
  const ri12Line = libLines.find(l => /\bfunction\s+__ri12\b|\bconst\s+__ri12\s*=/.test(l));

  if (etcStart <= 0 || etcEnd <= etcStart || !eplLine || parseStart < 0 || parseEnd < 0) {
    throw new Error('Could not locate live Judge Enforcer Record parser slice in Shared Library');
  }

  const src = [
    ri12Line || 'const __ri12 = () => null;',
    libLines.slice(etcStart, etcEnd).join('\n'),
    'const ECW = { J6B: {} };',
    'const __eid = { bare_number: 0, seat_beside_id: 0, mapped_by_order: 0, calls_mapped: [], unmapped: 0 };',
    eplLine,
    libLines.slice(parseStart, parseEnd + 1).join('\n'),
    'function parseCall(batchItems, replyObj) {',
    '  B = [{ ids: batchItems }];',
    '  R = [replyObj];',
    '  Object.keys(V).forEach(k => delete V[k]);',
    '  errors.length = 0;',
    '  Object.keys(errAt).forEach(k => delete errAt[k]);',
    '  Object.assign(__eid, { bare_number: 0, seat_beside_id: 0, mapped_by_order: 0, calls_mapped: [], unmapped: 0, seat_first: 0, epl_fanout: 0 });',
    '  ECW.J6B = {};',
    '  __RUN_PARSE__();',
    '  const out = {};',
    '  for (const x of batchItems) {',
    '    const id = String(x.id).toUpperCase();',
    '    const v = V[id] || null;',
    '    const ec = v && (v.v === "DISAGREE" || v.v === "NO ANSWER")',
    '      ? (x.rule === "E-B7" && v.v === "DISAGREE" && v.right !== "SAME GROUND" ? (v.right || "NO RIGHT") : ETC(x.rule, v.right, v.why, x.flagged_line))',
    '      : null;',
    '    const verdict = ec ? "CONTRADICTED" : (v ? v.v : "NO VERDICT");',
    '    out[id] = { v, verdict, etc: ec, j6b: ECW.J6B[id] || "" };',
    '  }',
    '  return { parsed: out, allV: { ...V }, errors: [...errors], errAt: { ...errAt }, eid: { ...__eid } };',
    '}',
  ].join('\n');

  // Wrap lines[parseStart..parseEnd] inside __RUN_PARSE__ function
  const wrappedSrc = src.replace(
    libLines.slice(parseStart, parseEnd + 1).join('\n'),
    'let B = [], R = [];\n' +
    'const V = {}; const errors = []; const errAt = {};\n' +
    'function __RUN_PARSE__() {\n' +
    libLines.slice(parseStart + 1, parseEnd + 1).join('\n') +
    '\n}'
  );

  const ctx = vm.createContext({ RegExp, Array, Object, String, Number, Set, Map, JSON, Math });
  vm.runInContext(wrappedSrc, ctx, { filename: 'SharedLibrary_JudgeEnforcerRecord_slice.js' });
  return {
    parseCall: ctx.parseCall,
    lines: { etcStart, etcEnd, parseStart, parseEnd },
  };
}

/**
 * Recover each batch row's exact line ID (e.g., B32.1, H10.1, P1.2) from the
 * stored prompt_sent item blocks, verifying alignment against batchRows.
 */
function extractBatchIdsFromPrompt(promptSent, batchRows) {
  const bodyIdx = promptSent.indexOf('\nITEM ');
  const itemText = bodyIdx >= 0 ? promptSent.slice(bodyIdx) : promptSent;
  const blocks = itemText.split(/\n(?=ITEM [BVKYHZPRS]\d+\s*\()/).filter(b => /^ITEM [BVKYHZPRS]\d+\s*\(/.test(b));
  const ids = [];
  for (const blk of blocks) {
    const hm = blk.match(/^ITEM ([BVKYHZPRS]\d+)\s*\((E-[A-Z0-9]+)/);
    if (!hm) continue;
    const itemCode = hm[1];
    const replyLineM = blk.match(/REPLY LINES DUE FOR THIS ITEM:\s*([^\n(]+)/);
    if (replyLineM) {
      for (const tok of replyLineM[1].split(',')) {
        const clean = tok.trim();
        if (/^[BVKYHZPRS]\d+\.\d+$/.test(clean)) ids.push(clean);
      }
    } else {
      const lineM = blk.match(/THE LINE \(([BVKYHZPRS]\d+\.\d+),/) || blk.match(/^- ([BVKYHZPRS]\d+\.\d+) \(/m);
      ids.push(lineM ? lineM[1] : itemCode + '.1');
    }
  }
  if (ids.length !== batchRows.length) {
    throw new Error(`ID extraction count mismatch at head=${batchRows[0].id}: extracted ${ids.length} vs ${batchRows.length} rows`);
  }
  return batchRows.map((r, i) => {
    const id = ids[i];
    const expPrefix = RULE_PREFIX[r.rule];
    if (expPrefix && id[0] !== expPrefix) {
      throw new Error(`ID prefix mismatch at row ${r.id}: rule=${r.rule} expected ${expPrefix}* got ${id}`);
    }
    return {
      id,
      rowId: r.id,
      seat: r.seat,
      rule: r.rule,
      item: r.item,
      flagged_line: r.flagged_line,
      response_line: r.response_line,
      cure_reason: r.cure_reason,
    };
  });
}

function loadRunBatches(runId, buildRounds516) {
  const dir = AUDIT_DIRS[runId];
  const drRaw = JSON.parse(fs.readFileSync(path.join(dir, 'debate_row.json'), 'utf8'));
  const dr = Array.isArray(drRaw) ? drRaw[0] : drRaw;
  const el = JSON.parse(fs.readFileSync(path.join(dir, 'enforcer_log.json'), 'utf8'));
  const pkgRec = buildRounds516(dr);

  const batches = [];
  let cur = null;
  for (const r of el) {
    if (r.prompt_sent && r.prompt_sent.includes('RULE ONE VERSE')) {
      cur = { runId, headId: r.id, head: r, rows: [] };
      batches.push(cur);
    } else if (r.prompt_sent) {
      cur = null;
    }
    if (cur) cur.rows.push(r);
  }
  return { dr, el, pkgRec, batches };
}

function parseStoredCureVerdict(cureReason) {
  const s = String(cureReason || '');
  const heldM = s.match(/^ENFORCER HELD \((pkg[A-Z0-9]+),[^)]*\)\s*(?:\(right:\s*([A-Z ]+?)\))?/);
  if (heldM) return { top: 'HELD', pkg: heldM[1], right: heldM[2] || '' };
  const m = s.match(/^ENFORCER (AGREE|DISAGREE|NO ANSWER|NO VERDICT|CONTRADICTED)(?:\s*\(right:\s*([A-Z ]+?)\))?/);
  if (!m) return { top: 'OTHER', pkg: null, right: '' };
  return { top: m[1], pkg: null, right: m[2] || '' };
}

/**
 * Expand stored prompt_sent into exact pre-send wire user message and 2-message /
 * 4-message (OBJ-11 cache-ready) payloads, verifying section 04.0 & Rulings 382/383.
 */
function buildBenchPayloads(batch, prompts, pkgRec, modelSlug) {
  const rawPrompt = String(batch.head.prompt_sent || '');
  // Strip Judge Enforcer Record's "; prompt_tokens N" annotation to restore pre-send placeholder
  const cleanUserWithPh = rawPrompt.replace(
    /(\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run); prompt_tokens \d+(\])/,
    '$1$4'
  );
  const phMatch = cleanUserWithPh.match(/(\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n)/);
  if (!phMatch) throw new Error(`Missing [THE ROUNDS IN FULL] placeholder in head=${batch.headId}`);

  const fullUserPrompt = cleanUserWithPh.replace(phMatch[1], pkgRec.rounds516);
  const placeholderPrefix = prompts.RULES + '\n\n';
  if (!cleanUserWithPh.startsWith(placeholderPrefix)) {
    throw new Error(`RULES mismatch at head=${batch.headId}: stored prompt_sent prefix diverges from live Shared Library RULES`);
  }
  const afterRounds = cleanUserWithPh.slice(cleanUserWithPh.indexOf(phMatch[1]) + phMatch[1].length);

  const baseline2Msg = {
    model: modelSlug,
    max_tokens: 16000,
    temperature: 0,
    messages: [
      { role: 'system', content: prompts.SYSTEM_FULL },
      { role: 'user', content: fullUserPrompt },
    ],
  };

  const OBJ11_ASSISTANT_ACK = 'Understood. I have the rules and the full debate rounds in context. Send the items to check.';

  // 4-message cache layout matching OBJ-11 LIB[3247]: plain strings in messages[0..3]
  // (provider-specific cache_control wrapping is handled downstream by Prepare Direct Request)
  const cache4Msg = {
    model: modelSlug,
    max_tokens: 16000,
    temperature: 0,
    messages: [
      { role: 'system', content: prompts.SYSTEM_FULL },
      { role: 'user', content: placeholderPrefix + pkgRec.rounds516 },
      { role: 'assistant', content: OBJ11_ASSISTANT_ACK },
      { role: 'user', content: afterRounds },
    ],
  };

  if (cache4Msg.messages.some(m => typeof m.content !== 'string')) {
    throw new Error('OBJ-11 wire-format violation: cache4Msg messages[0..3] must carry plain strings');
  }
  if (cache4Msg.messages[2].content !== OBJ11_ASSISTANT_ACK) {
    throw new Error('OBJ-11 wire-format violation: assistant ack mismatch');
  }

  // Security / compliance assertions: Rulings 382 & 383 + section 04.0
  for (const payload of [baseline2Msg, cache4Msg]) {
    if ('reasoning' in payload || 'reasoning_effort' in payload || 'thinkingConfig' in payload) {
      throw new Error('Section 04.0 violation: reasoning/thinkingConfig field present in payload');
    }
    const serialized = JSON.stringify(payload);
    if (/drift_guard|compaction_read|DG-(?!61\b)\d+/i.test(serialized)) {
      throw new Error('Rulings 382/383 violation: non-live drift_guard text leaked into Judge Enforcer payload');
    }
  }

  return {
    placeholderLen: Number(phMatch[2]),
    placeholderMd5: phMatch[3],
    reconstructedRoundsLen: pkgRec.rounds516.length,
    reconstructedRoundsMd5: md5Hex(pkgRec.rounds516).slice(0, 8),
    postureTailGapChars: Number(phMatch[2]) - pkgRec.rounds516.length,
    baseline2Msg,
    cache4Msg,
  };
}

function evaluateCandidateOnSet(name, selectedBatches, parser, replyLookupFn, targetById) {
  const rowsOut = [];
  let totalRows = 0;
  let noVerdictCount = 0;
  let contradictedCount = 0;
  let unmappedFaults = 0;
  let targetDrops = 0;
  let targetMatchesLuna = 0;
  let targetChanges = 0;
  let controlDrops = 0;
  let controlAgreementsWithLuna = 0;
  let controlTotal = 0;

  for (const b of selectedBatches) {
    const reply = replyLookupFn(b);
    const res = parser.parseCall(b.batchItems, reply);
    unmappedFaults += res.eid.unmapped || 0;

    for (const item of b.batchItems) {
      totalRows++;
      const p = res.parsed[item.id];
      const stored = parseStoredCureVerdict(item.cure_reason);
      const tSpec = targetById.get(item.rowId) || null;
      const isControl = b.kind === 'CONTROL';

      if (p.verdict === 'NO VERDICT') noVerdictCount++;
      if (p.verdict === 'CONTRADICTED') contradictedCount++;

      // Score using effective verdict (p.verdict: CONTRADICTED/NO VERDICT/AGREE/DISAGREE/NO ANSWER)
      // so a pkgETC self-contradicted DISAGREE never counts as matching stored gpt-6-luna.
      const effectiveVerdict = p.verdict;
      const rawVerdict = p.v ? p.v.v : 'NO VERDICT';
      const parsedRight = p.v ? p.v.right : '';

      if (tSpec) {
        if (effectiveVerdict === 'NO VERDICT') targetDrops++;
        const sameAsStored = effectiveVerdict === (stored.top === 'HELD' ? 'DISAGREE' : stored.top) && parsedRight === stored.right;
        if (sameAsStored) targetMatchesLuna++;
        else targetChanges++;
      } else if (isControl) {
        controlTotal++;
        if (effectiveVerdict === 'NO VERDICT') controlDrops++;
        const lunaTop = stored.top === 'HELD' ? 'DISAGREE' : stored.top;
        if (effectiveVerdict === lunaTop && parsedRight === stored.right) controlAgreementsWithLuna++;
      }

      rowsOut.push({
        runId: b.runId,
        headId: b.headId,
        rowId: item.rowId,
        lineId: item.id,
        kind: tSpec ? 'TARGET' : (isControl ? 'CONTROL' : 'SIBLING'),
        failureClass: tSpec ? tSpec.failureClass : null,
        seat: item.seat,
        rule: item.rule,
        item: item.item,
        storedLuna: { rawTop: stored.top, pkg: stored.pkg, right: stored.right },
        parsed: { verdict: effectiveVerdict, rawV: rawVerdict, right: parsedRight, why: p.v ? p.v.why : '' },
      });
    }
  }

  return {
    name,
    batches: selectedBatches.length,
    totalRows,
    noVerdictCount,
    contradictedCount,
    unmappedFaults,
    targetTotal: targetById.size,
    targetDrops,
    targetMatchesLuna,
    targetChanges,
    controlTotal,
    controlDrops,
    controlAgreementsWithLuna,
    rows: rowsOut,
  };
}

function runNegativeAndFormatControls(parser, allBatches, targetById) {
  const results = [];

  // Control 1: Dropped target H10.1 in 60907 batch must yield NO VERDICT & targetDrops >= 1
  const b60907 = allBatches.find(b => b.headId === 60907);
  const droppedReply = String(b60907.head.full_reply || '').replace(/^ENFORCER:\s*H10\.1[^\n]*\n?/im, '');
  const rDrop = evaluateCandidateOnSet('neg_drop_H10', [b60907], parser, () => ({ choices: [{ message: { content: droppedReply } }] }), new Map([[60907, targetById.get(60907)]]));
  results.push({
    name: 'neg_silent_drop_caught',
    pass: rDrop.rows.find(x => x.rowId === 60907).parsed.verdict === 'NO VERDICT' && rDrop.targetDrops === 1,
    detail: `H10.1 verdict=${rDrop.rows.find(x => x.rowId === 60907).parsed.verdict}, targetDrops=${rDrop.targetDrops}`,
  });

  // Control 2: Self-contradiction pkgETC caught on E-ANS target (DISAGREE -- RIGHT: MEETS, why concludes misses)
  // Must yield CONTRADICTED, contradictedCount=1, targetMatchesLuna=0, targetChanges=1
  const b61543 = allBatches.find(b => b.headId === 61543);
  const etcReply = 'ENFORCER: B107.1 -- DISAGREE -- RIGHT: MEETS -- John 1:13 speaks of plural believers, so the right grade is MISSES.';
  const rEtc = evaluateCandidateOnSet('neg_pkgETC_target', [b61543], parser, () => ({ choices: [{ message: { content: etcReply } }] }), new Map([[61544, targetById.get(61544)]]));
  const row107 = rEtc.rows.find(x => x.rowId === 61544);
  results.push({
    name: 'neg_pkgETC_self_contradiction_caught',
    pass: row107.parsed.verdict === 'CONTRADICTED' && rEtc.contradictedCount === 1 && rEtc.targetMatchesLuna === 0 && rEtc.targetChanges === 1,
    detail: `B107.1 verdict=${row107.parsed.verdict}, contradictedCount=${rEtc.contradictedCount}, targetMatchesLuna=${rEtc.targetMatchesLuna}, targetChanges=${rEtc.targetChanges}`,
  });

  // Control 3: Self-contradiction pkgETC on a CONTROL batch DISAGREE row must NOT inflate controlAgreementsWithLuna
  const b60875 = allBatches.find(b => b.headId === 60875);
  const etcCtrlReply = 'ENFORCER: K1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- so the right ruling is BROKEN.';
  const rEtcCtrl = evaluateCandidateOnSet('neg_pkgETC_control', [b60875], parser, () => ({ choices: [{ message: { content: etcCtrlReply } }] }), new Map());
  const row60875 = rEtcCtrl.rows.find(x => x.rowId === 60875);
  results.push({
    name: 'neg_pkgETC_control_not_matched',
    pass: row60875.parsed.verdict === 'CONTRADICTED' && rEtcCtrl.contradictedCount === 1 && rEtcCtrl.controlAgreementsWithLuna === 0,
    detail: `60875 verdict=${row60875.parsed.verdict}, contradictedCount=${rEtcCtrl.contradictedCount}, controlAgreementsWithLuna=${rEtcCtrl.controlAgreementsWithLuna}`,
  });

  // Control 4: Unmapped label triggers pkgEID unmapped fault & NO VERDICT
  const rUnmap = parser.parseCall(b61543.batchItems, { choices: [{ message: { content: 'ENFORCER: Q99.1 -- AGREE -- RIGHT: MEETS -- bogus label.' } }] });
  results.push({
    name: 'neg_pkgEID_unmapped_label_caught',
    pass: rUnmap.parsed.B107_1 ? false : (rUnmap.parsed['B107.1'].verdict === 'NO VERDICT' && rUnmap.eid.unmapped === 1 && rUnmap.errors.length === 1),
    detail: `errors=${rUnmap.errors.length}, eid.unmapped=${rUnmap.eid.unmapped}`,
  });

  // Control 5: Seat-first format ENFORCER: sol (B107.1) -- AGREE -- RIGHT: MISSES -- ... normalized cleanly
  const rSeatFirst = parser.parseCall(b61543.batchItems, { choices: [{ message: { content: '**ENFORCER: sol (B107.1)** -- AGREE -- RIGHT: MISSES -- John 1:13 plural believers.' } }] });
  results.push({
    name: 'fmt_seat_first_and_markdown_normalized',
    pass: rSeatFirst.parsed['B107.1'].verdict === 'AGREE' && rSeatFirst.parsed['B107.1'].v.right === 'MISSES' && rSeatFirst.eid.seat_first === 1,
    detail: `B107.1=${rSeatFirst.parsed['B107.1'].verdict}:${rSeatFirst.parsed['B107.1'].v.right}, seat_first=${rSeatFirst.eid.seat_first}`,
  });

  // Control 6: Empty content reply (finish_reason length) fails closed with error
  const rEmpty = parser.parseCall(b61543.batchItems, { choices: [{ finish_reason: 'length', message: { content: '' } }] });
  results.push({
    name: 'neg_empty_length_reply_fails_closed',
    pass: rEmpty.errors.length === 1 && /empty content \(finish_reason length\)/.test(rEmpty.errors[0]) && rEmpty.parsed['B107.1'].verdict === 'NO VERDICT',
    detail: `error="${rEmpty.errors[0]}"`,
  });

  return results;
}

function main() {
  const opts = parseArgs(process.argv);
  if (opts.help) {
    console.log('Usage: node candidate/replay_obj10_enforcer.js [--export-prompts <dir>] [--candidate name=bundle.json] [--json]');
    process.exit(0);
  }

  const wfArt = loadWorkflowArtifacts(opts.workflow);
  const prompts = extractEnforcerPrompts(wfArt.libLines);
  const buildRounds516 = buildPkgRecRoundsBuilder(wfArt.libCode, wfArt.pbCode);
  const parser = buildLiveRecordParser(wfArt.libLines);

  const runs = {
    '43759': loadRunBatches('43759', buildRounds516),
    '43866': loadRunBatches('43866', buildRounds516),
  };

  const targetById = new Map(TARGET_SPECS.map(t => [t.id, t]));
  const selectedBatches = [];
  const seenHeads = new Set();

  for (const runId of ['43759', '43866']) {
    for (const b of runs[runId].batches) {
      const targetRows = b.rows.filter(r => targetById.has(r.id));
      const ctrlSpec = CONTROL_HEADS.find(c => c.runId === runId && c.headId === b.headId);
      if (!targetRows.length && !ctrlSpec) continue;
      if (seenHeads.has(`${runId}:${b.headId}`)) continue;
      seenHeads.add(`${runId}:${b.headId}`);

      const batchItems = extractBatchIdsFromPrompt(b.head.prompt_sent, b.rows);
      const payloads = buildBenchPayloads(b, prompts, runs[runId].pkgRec, 'openai/gpt-6.1-sol');
      selectedBatches.push({
        runId,
        headId: b.headId,
        kind: targetRows.length ? 'TARGET' : 'CONTROL',
        label: ctrlSpec ? ctrlSpec.label : `${runId}_target_${b.headId}`,
        head: b.head,
        rows: b.rows,
        batchItems,
        targetRowIds: targetRows.map(r => r.id),
        payloads,
      });
    }
  }

  // Assert all 11 targets and all 8 controls were extracted
  const foundTargetIds = new Set(selectedBatches.flatMap(b => b.targetRowIds));
  if (foundTargetIds.size !== TARGET_SPECS.length) {
    throw new Error(`Expected ${TARGET_SPECS.length} target rows, extracted ${foundTargetIds.size}`);
  }
  const foundControls = selectedBatches.filter(b => b.kind === 'CONTROL').length;
  if (foundControls !== CONTROL_HEADS.length) {
    throw new Error(`Expected ${CONTROL_HEADS.length} control batches, extracted ${foundControls}`);
  }

  // 1. Baseline Fidelity Gate: score stored gpt-6-luna replies through live parser
  const baselineEval = evaluateCandidateOnSet(
    'gpt-6-luna (stored)',
    selectedBatches,
    parser,
    b => ({ choices: [{ message: { content: b.head.full_reply || '' } }] }),
    targetById
  );

  // Check 100% fidelity against stored cure_reason on all 16 batches (accounting for post-parser guards)
  const fidelityMismatches = [];
  for (const r of baselineEval.rows) {
    if (r.storedLuna.rawTop === 'HELD') {
      // Held by pkgEPS / pkgEPB / pkgEAW / etc. after LLM returned DISAGREE
      if (r.parsed.verdict !== 'DISAGREE') {
        fidelityMismatches.push({ rowId: r.rowId, reason: `stored HELD(${r.storedLuna.pkg}) expected raw DISAGREE, got ${r.parsed.verdict}` });
      }
    } else if (r.storedLuna.rawTop === 'CONTRADICTED') {
      if (r.parsed.verdict !== 'CONTRADICTED') {
        fidelityMismatches.push({ rowId: r.rowId, reason: `stored CONTRADICTED, got ${r.parsed.verdict}` });
      }
    } else if (r.parsed.verdict !== r.storedLuna.rawTop || (r.parsed.right || '') !== (r.storedLuna.right || '')) {
      fidelityMismatches.push({
        rowId: r.rowId,
        reason: `stored ${r.storedLuna.rawTop}(${r.storedLuna.right}) != parsed ${r.parsed.verdict}(${r.parsed.right})`,
      });
    }
  }
  if (fidelityMismatches.length) {
    throw new Error(`Baseline fidelity mismatch (${fidelityMismatches.length}): ${JSON.stringify(fidelityMismatches.slice(0, 5))}`);
  }

  // Verify stored target failure signature: 2 silent drops + 9 DISAGREE pushes = 11/11 reproduced
  const targetRowsEval = baselineEval.rows.filter(r => r.kind === 'TARGET');
  const storedTargetDrops = targetRowsEval.filter(r => r.parsed.verdict === 'NO VERDICT').length;
  const storedTargetDisagrees = targetRowsEval.filter(r => r.parsed.verdict === 'DISAGREE').length;
  if (storedTargetDrops !== 2 || storedTargetDisagrees !== 9) {
    throw new Error(`Expected 2 NO VERDICT drops + 9 DISAGREE on 11 targets, got drops=${storedTargetDrops}, disagrees=${storedTargetDisagrees}`);
  }

  // 2. Run synthetic negative & format controls
  const negControls = runNegativeAndFormatControls(parser, selectedBatches, targetById);
  const failedNeg = negControls.filter(c => !c.pass);
  if (failedNeg.length) {
    throw new Error('Negative/format controls failed: ' + JSON.stringify(failedNeg));
  }

  // 3. Optional candidate scoring (--candidate name=bundle.json)
  const candidateEvals = [];
  for (const cand of opts.candidates) {
    const bundle = JSON.parse(fs.readFileSync(cand.file, 'utf8'));
    const ev = evaluateCandidateOnSet(
      cand.name,
      selectedBatches,
      parser,
      b => {
        const entry = bundle[`${b.runId}:${b.headId}`] ?? bundle[String(b.headId)];
        if (!entry) return { error: { message: `missing reply for ${b.runId}:${b.headId}` } };
        if (typeof entry === 'string') return { choices: [{ message: { content: entry } }] };
        if (entry.choices) return entry;
        return { choices: [{ finish_reason: entry.finish_reason || 'stop', message: { content: entry.content || '' } }] };
      },
      targetById
    );
    candidateEvals.push(ev);
  }

  // 4. Optional offline prompt staging (--export-prompts <dir>)
  let exportedCount = 0;
  if (opts.exportPrompts) {
    fs.mkdirSync(opts.exportPrompts, { recursive: true });
    const manifest = {
      generated_at: new Date().toISOString(),
      workflow_sha: wfArt.sha,
      sys_len: prompts.SYS.length,
      jagr_len: prompts.__JAGR.length,
      rules_len: prompts.RULES.length,
      batches: [],
    };
    for (const b of selectedBatches) {
      const slug = `${b.runId}_${b.headId}_${b.kind.toLowerCase()}`;
      const file2 = `${slug}_2msg.json`;
      const file4 = `${slug}_4msg_cache.json`;
      fs.writeFileSync(path.join(opts.exportPrompts, file2), JSON.stringify(b.payloads.baseline2Msg, null, 2));
      fs.writeFileSync(path.join(opts.exportPrompts, file4), JSON.stringify(b.payloads.cache4Msg, null, 2));
      manifest.batches.push({
        runId: b.runId,
        headId: b.headId,
        kind: b.kind,
        label: b.label,
        itemCount: b.batchItems.length,
        lineIds: b.batchItems.map(x => x.id),
        targetRowIds: b.targetRowIds,
        placeholderLen: b.payloads.placeholderLen,
        placeholderMd5: b.payloads.placeholderMd5,
        reconstructedRoundsLen: b.payloads.reconstructedRoundsLen,
        reconstructedRoundsMd5: b.payloads.reconstructedRoundsMd5,
        postureTailGapChars: b.payloads.postureTailGapChars,
        files: { baseline2Msg: file2, cache4Msg: file4 },
      });
      exportedCount += 2;
    }
    fs.writeFileSync(path.join(opts.exportPrompts, 'manifest.json'), JSON.stringify(manifest, null, 2));
  }

  const report = {
    status: 'PASS',
    workflow_sha: wfArt.sha,
    prompt_extraction: {
      sys_chars: prompts.SYS.length,
      jagr_chars: prompts.__JAGR.length,
      system_full_chars: prompts.SYSTEM_FULL.length,
      rules_chars: prompts.RULES.length,
      lib_lines: prompts.lines,
      parser_lines: parser.lines,
    },
    dataset: {
      batches_total: selectedBatches.length,
      target_batches: selectedBatches.filter(b => b.kind === 'TARGET').length,
      control_batches: foundControls,
      rows_total: baselineEval.totalRows,
      target_rows: TARGET_SPECS.length,
      sibling_rows_in_target_batches: selectedBatches.filter(b => b.kind === 'TARGET').reduce((a, b) => a + b.rows.length, 0) - TARGET_SPECS.length,
      control_rows: baselineEval.controlTotal,
      pkgREC: {
        '43759': {
          placeholder_len: selectedBatches.find(b => b.runId === '43759').payloads.placeholderLen,
          reconstructed_rounds_len: runs['43759'].pkgRec.rounds516.length,
          posture_tail_gap_chars: selectedBatches.find(b => b.runId === '43759').payloads.postureTailGapChars,
        },
        '43866': {
          placeholder_len: selectedBatches.find(b => b.runId === '43866').payloads.placeholderLen,
          reconstructed_rounds_len: runs['43866'].pkgRec.rounds516.length,
          posture_tail_gap_chars: selectedBatches.find(b => b.runId === '43866').payloads.postureTailGapChars,
        },
      },
    },
    baseline_fidelity: {
      fidelity_mismatches: fidelityMismatches.length,
      stored_target_drops: storedTargetDrops,
      stored_target_disagrees: storedTargetDisagrees,
      total_no_verdict: baselineEval.noVerdictCount,
      total_contradicted: baselineEval.contradictedCount,
      unmapped_faults: baselineEval.unmappedFaults,
      targets: targetRowsEval.map(r => ({
        runId: r.runId,
        rowId: r.rowId,
        lineId: r.lineId,
        seat: r.seat,
        rule: r.rule,
        item: r.item,
        failureClass: r.failureClass,
        parsedVerdict: r.parsed.verdict,
        parsedRight: r.parsed.right,
        storedTop: r.storedLuna.rawTop,
        storedPkg: r.storedLuna.pkg,
      })),
    },
    negative_and_format_controls: negControls,
    candidates: candidateEvals.map(c => ({
      name: c.name,
      totalRows: c.totalRows,
      noVerdictCount: c.noVerdictCount,
      contradictedCount: c.contradictedCount,
      unmappedFaults: c.unmappedFaults,
      targetDrops: c.targetDrops,
      targetChangesVsLuna: c.targetChanges,
      targetMatchesLuna: c.targetMatchesLuna,
      controlDrops: c.controlDrops,
      controlAgreementsWithLuna: c.controlAgreementsWithLuna,
      controlTotal: c.controlTotal,
      targetDetails: c.rows.filter(r => r.kind === 'TARGET'),
    })),
    exported_payload_files: exportedCount,
  };

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`OBJ-10 Offline Enforcer Comparison Harness: ${report.status}`);
  console.log(`Workflow sha: ${report.workflow_sha}`);
  console.log(`Prompts (Shared Library): SYS=${prompts.SYS.length}, __JAGR=${prompts.__JAGR.length}, RULES=${prompts.RULES.length} chars`);
  console.log(`Dataset: ${report.dataset.batches_total} batches (${report.dataset.target_batches} target, ${report.dataset.control_batches} control), ${report.dataset.rows_total} rows (${report.dataset.target_rows} targets, ${report.dataset.sibling_rows_in_target_batches} siblings, ${report.dataset.control_rows} controls)`);
  console.log(`Baseline fidelity (gpt-6-luna): ${report.baseline_fidelity.fidelity_mismatches} mismatches across ${report.dataset.rows_total} rows; target signature: ${storedTargetDrops} silent drops + ${storedTargetDisagrees} DISAGREE = 11/11 reproduced`);
  for (const t of report.baseline_fidelity.targets) {
    console.log(`  [${t.runId}] id=${t.rowId} (${t.lineId}, ${t.seat}, ${t.rule}) ${t.failureClass} -> ${t.parsedVerdict}${t.parsedRight ? ' RIGHT:' + t.parsedRight : ''}${t.storedPkg ? ' [stored:' + t.storedTop + '/' + t.storedPkg + ']' : ''}`);
  }
  console.log(`Negative & format controls: ${negControls.filter(c => c.pass).length}/${negControls.length} PASS`);
  for (const c of negControls) console.log(`  ${c.pass ? 'PASS' : 'FAIL'} ${c.name}: ${c.detail}`);
  if (opts.exportPrompts) console.log(`Exported ${exportedCount} staged payloads (+ manifest.json) to ${opts.exportPrompts}`);
  for (const c of report.candidates) {
    console.log(`Candidate ${c.name}: drops=${c.targetDrops} (controls=${c.controlDrops}), targetChangesVsLuna=${c.targetChangesVsLuna}/${TARGET_SPECS.length}, controlMatchLuna=${c.controlAgreementsWithLuna}/${c.controlTotal}, contradicted=${c.contradictedCount}, unmapped=${c.unmappedFaults}`);
  }
}

main();
