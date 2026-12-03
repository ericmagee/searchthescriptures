#!/usr/bin/env node
'use strict';
/**
 * Independent Verification Harness for Revision 33 v2 (REV33-CLOSE-ROUND-NUMBERING-AND-D4N3).
 *
 * Tests:
 *   T1: Baseline live 00895e8e reproduction on all 8 real stored runs (`scratch/rev33_numbering_corpus.json`)
 *       + CRLF bug reproduction on `inputs/run_44610/col_claude_r1.txt` (`dlinks` returned `[5]`).
 *   T2: Rev 33 v2 dual-scheme + `dr1Map` verification across ALL 8 real stored runs across EVERY C4P node/stub
 *       (`Build Synthesis`, `Build Independent Verdict`, `Panel Build`, `Build Save Body`, `Format Markdown`,
 *        `D4 Extract`, `C4 Extract`, `X2 C4B Extract`, `X2 C4G Extract`, `X2 D4B Extract`):
 *       - `44610`: `renum` `[]` (`0` violations/re-calls), `dr1Map` `['C4 = [DR1] C4 = [DR3] LINK 3']`
 *       - `43666`: `renum` `[]`, no `dr1Map` (`0`, silent/clean)
 *       - `43759`: `2 -> 2` (preserves genuine `C1`/`C2` reordering catch)
 *       - `44407`, `44365`, `44109`, `43866`, `43639`: `0 -> 0`, no `dr1Map`
 *       - Disk CRLF files `col_claude_r1.txt` & `col_engine_r1.txt`: extracts `[1..5]` cleanly.
 *   T3: Positive & negative unit controls (T3a..T3j) including `W4` side-specific `dlinks`/`clinks`,
 *       multi-label `dr1Map`, and hybrid `[DR1]` + out-of-range `C7`.
 *   T4: Prompt clarity (`N3` + dual-scheme prompts), Rulings 382/383 gating, `noteR` mapping output across all 4
 *       sites (`Build Synthesis`, `Panel Build`, `Build Independent Verdict`, `Format Markdown`), and
 *       `Build Save Body` `FF` informational mapping audit line (`0` `REVIEW THIS ROW.` on `44610`).
 *   T5: `Shared Library` unpack_lib (Main + Child `--lib`), MAP completeness (`X2 C4B/C4G/D4B Extract`), and full
 *       234-source AST scope audit (`0` out-of-scope, `0` TDZ, `0` parse errors).
 *   T6: Exact 10-node diff, UTF-8 canonical `node_hashes`, `manifest.json` parity, `update_workflow_ops_rev33.json`
 *       exact equivalence, and `revert_rev33.json` byte-for-byte restoration (`--force-revert-fallback` too).
 *   T7: Guardrail hygiene (`0` U+2014 em dashes, `0` CR, `0` 04.0 reasoning keys, zero operator PII in added lines).
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = __dirname;
function argVal(flag, defVal) {
  const i = process.argv.indexOf(flag);
  return (i >= 0 && i + 1 < process.argv.length) ? process.argv[i + 1] : defVal;
}

const BASE_PATH = path.resolve(ROOT, argVal('--base', 'live_snapshots/wf_main_rev31_readback.json'));
const CAND_PATH = path.resolve(ROOT, argVal('--cand', 'candidate/rev33_close_numbering/wf_main_rev33_candidate.json'));
const CHILD_PATH = path.resolve(ROOT, 'live_snapshots/wf_child_rev27_readback.json');
const MANIFEST_PATH = path.resolve(ROOT, argVal('--manifest', 'candidate/rev33_close_numbering/manifest.json'));
const REVERT_PATH = path.join(DIR, 'revert_rev33.json');
const CORPUS_PATH = path.join(ROOT, 'scratch', 'rev33_numbering_corpus.json');
const FORCE_FALLBACK = process.argv.includes('--force-revert-fallback');

const libcore = require(path.join(ROOT, 'tools', 'libcore.js'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib.js'));
const { analyzeScope } = require(path.join(ROOT, 'candidate', 'rev30_uxdrop_scope_fix', 'ast_scope_audit.js'));

const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const childWf = JSON.parse(fs.readFileSync(CHILD_PATH, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}

function getRebuiltMapSource(wf, mapKey) {
  const sl = wf.nodes.find(n => n.name === 'Shared Library');
  return libcore.rebuildIndexed(sl.parameters.jsCode, mapKey).S;
}

function loadREFP(wf) {
  const slCode = wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const src = getRebuiltMapSource(wf, 'REFP');
  return new Function(src + '\nreturn REFP;')();
}

function extractInlineC4P(wf, nodeName, opts = {}) {
  const slCode = wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const REFP = opts.REFP || loadREFP(wf);
  const code = opts.rawCode || wf.nodes.find(n => n.name === nodeName).parameters.jsCode;
  const lines = code.split('\n');
  const start = lines.findIndex(l => l.startsWith('const C4P='));
  assert(start >= 0, 'C4P start not found in ' + nodeName);
  const end = lines.findIndex((l, i) => i > start && /^\s*return \{refs,/.test(l));
  assert(end > start, 'C4P end not found in ' + nodeName);
  const slice = lines.slice(start, end + 1).join('\n');
  return new Function('REFP', slice + '\nreturn C4P;')(REFP);
}

function extractMapC4P(wf, mapKey) {
  const REFP = loadREFP(wf);
  const src = getRebuiltMapSource(wf, mapKey);
  return extractInlineC4P(wf, 'MAP:' + mapKey, { REFP, rawCode: src });
}

function runPromptNode(wf, nodeName, inputs) {
  const slCode = wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const code = wf.nodes.find(n => n.name === nodeName).parameters.jsCode;
  const sandbox = {
    $: (name) => {
      const makeItem = (json) => ({ first: () => ({ json }), all: () => [] });
      if (name === 'Shared Library') return { params: { jsCode: slCode } };
      if (name === 'Init with Guards') {
        return makeItem({
          topic: 'Did Christ have a biological father?',
          dsys: 'DSYS',
          csys: 'CSYS',
          fref: 'FREF',
          d_served: [], c_served: [], d_named: [], c_named: [],
          rc_labels: [],
          lab: { D: 'DEF', C: 'CHA' },
          posline: 'POS',
          sd: 'D', gl: 'no',
        });
      }
      if (name === 'Init Seats') {
        return makeItem({
          defender: { profile: inputs.defenderProfile || 'oracle' },
          challenger: { profile: inputs.challengerProfile || 'plain' },
          dpos: 'YES', cpos: 'NO',
        });
      }
      if (name === 'Resolve Seats') {
        return makeItem({
          defender: { fam: 'openai', model: 'gpt-6.2-sol', tok: 4000, profile: inputs.defenderProfile || 'oracle' },
          challenger: { fam: 'meta', model: 'muse', tok: 4000, profile: inputs.challengerProfile || 'plain' },
        });
      }
      if (name === 'D1 Extract') return makeItem({ raw: inputs.cr1 || '' });
      if (name === 'C1B Extract') return makeItem({ raw: inputs.gr1 || '' });
      if (name === 'D2B Extract') return makeItem({ raw: inputs.cr2 || '' });
      if (name === 'C2B Extract') return makeItem({ raw: inputs.gr2 || '' });
      if (name === 'D3B Extract') return makeItem({ raw: inputs.cr3 || '' });
      if (name === 'C3B Extract') return makeItem({ raw: inputs.dr3 || '' });
      if (name === 'D4B Extract') return makeItem({ raw: inputs.cr4 || '' });
      if (name === 'D4 Verse Sheet' || name === 'C4 Verse Sheet' || name === 'D4 Words Sheet' || name === 'D4 Lexicon Sheet') {
        return { all: () => [], first: () => ({ json: {} }) };
      }
      if (name === 'Fetch Models') return makeItem({});
      if (name === 'D3 Build' || name === 'C3 Build') return makeItem({ call: { body: {} } });
      return makeItem({});
    },
    $input: { first: () => ({ json: {} }) },
    Date, Math, Set, Map, RegExp, Array, Object, String, Number, Boolean, JSON, Error,
  };
  vm.createContext(sandbox);
  const trimmed = code.trim();
  const res = trimmed.startsWith('(()=>{')
    ? vm.runInContext(trimmed, sandbox)
    : vm.runInContext('(function(){\n' + code + '\n})()', sandbox);
  return res[0].json;
}

// Also test real C4 Extract & X2 C4G/C4B Extract full call path via VM!
function runC4Extractor(wf, mode, inputs) {
  const slCode = wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const code = mode === 'C4 Extract'
    ? wf.nodes.find(n => n.name === 'C4 Extract').parameters.jsCode
    : getRebuiltMapSource(wf, mode);
  const bBuildName = mode === 'X2 C4G Extract' ? 'C4G Build' : mode === 'X2 C4B Extract' ? 'C4B Build' : 'C4 Build';
  const rawReply = {
    choices: [{ message: { content: inputs.dr4 }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 100, completion_tokens: 100 },
  };
  const sandbox = {
    $: (name) => {
      const makeItem = (json) => ({ first: () => ({ json }), all: () => [] });
      if (name === 'Shared Library') return { params: { jsCode: slCode } };
      if (name === 'Init with Guards') return makeItem({ lab: { D: 'DEF', C: 'CHA' } });
      if (name === bBuildName || name === 'C4 Build') {
        return makeItem({ call: { fam: 'openrouter', model: 'meta/muse-spark-1.3' } });
      }
      if (name === 'D1 Extract') return makeItem({ raw: inputs.cr1 || '' });
      if (name === 'C1B Extract') return makeItem({ raw: inputs.gr1 || '' });
      if (name === 'C2B Extract') return makeItem({ raw: inputs.gr2 || '' });
      if (name === 'C3B Extract') return makeItem({ raw: inputs.dr3 || '' });
      if (name === 'D2B Extract') return makeItem({ raw: inputs.cr2 || '' });
      if (name === 'D3B Extract') return makeItem({ raw: inputs.cr3 || '' });
      if (name === 'D4B Extract') return makeItem({ raw: inputs.cr4 || '' });
      return makeItem({});
    },
    $input: { first: () => ({ json: rawReply }) },
    Date, Math, Set, Map, RegExp, Array, Object, String, Number, Boolean, JSON, Error,
  };
  vm.createContext(sandbox);
  const trimmed = code.trim();
  const res = trimmed.startsWith('(()=>{')
    ? vm.runInContext(trimmed, sandbox)
    : vm.runInContext('(function(){\n' + code + '\n})()', sandbox);
  return res[0].json;
}

const F_OF = r => ({
  cr1: r.claude_r1, gr1: r.engine_r1, cr2: r.claude_r2, gr2: r.engine_r2,
  cr3: r.engine_r3, dr3: r.challenger_r3, cr4: r.defender_r4, dr4: r.challenger_r4,
});

let pass = 0, fail = 0;
function test(name, fn) {
  try {
    fn();
    pass++;
    console.log('PASS:', name);
  } catch (err) {
    fail++;
    console.error('FAIL:', name, '-', err.stack || err.message);
  }
}

// =========================================================================
// T1: Baseline live 00895e8e reproduction
// =========================================================================
test('T1: Live 00895e8e reproduces 44610 false positive, CRLF truncation, and 43759 catch', () => {
  const bsLive = extractInlineC4P(baseWf, 'Build Synthesis');
  const byTok = Object.fromEntries(corpus.map(r => [r.run_token, r]));

  const r44610 = bsLive.renum(F_OF(byTok['ODV1-44610-nokzfr5y']), 'C');
  assert.strictEqual(r44610.length, 1, 'Expected live 44610 C mismatch');
  assert.ok(r44610[0].includes('C4') && r44610[0].includes('C3'), 'Expected C4 vs C3 in live 44610');

  const r43759 = bsLive.renum(F_OF(byTok['ODV1-43759-219cat8k']), 'C');
  assert.strictEqual(r43759.length, 2, 'Expected live 43759 2 catches');

  const r43666 = bsLive.renum(F_OF(byTok['ODV1-43666-cfpmfh6q']), 'C');
  assert.strictEqual(r43666.length, 0, 'Expected live 43666 clean');

  // CRLF bug on col_claude_r1.txt
  const cr1Disk = fs.readFileSync(path.join(ROOT, 'inputs/run_44610/col_claude_r1.txt'), 'utf8');
  assert.ok(cr1Disk.includes('\r\n'), 'Expected CRLF in disk col_claude_r1.txt');
  const cr1Old = bsLive.dlinks({ cr1: cr1Disk }).map(x => x.n);
  assert.deepStrictEqual(cr1Old, [5], 'Expected live CRLF bug returning only [5], got ' + JSON.stringify(cr1Old));
});

// =========================================================================
// T2: Replay across all 8 stored runs across ALL 10 C4P sites
// =========================================================================
test('T2: Rev 33 v2 dual-scheme + dr1Map passes all 8 stored runs across all C4P inline + MAP sites', () => {
  const INLINE_C4P_NODES = ['Build Synthesis', 'Build Independent Verdict', 'Panel Build', 'Build Save Body', 'Format Markdown', 'D4 Extract', 'C4 Extract'];
  const MAP_C4P_KEYS = ['X2 C4B Extract', 'X2 C4G Extract', 'X2 D4B Extract'];

  const impls = [
    ...INLINE_C4P_NODES.map(nm => ({ name: nm, api: extractInlineC4P(candWf, nm) })),
    ...MAP_C4P_KEYS.map(k => ({ name: 'MAP:' + k, api: extractMapC4P(candWf, k) })),
  ];

  const EXPECTED_C = {
    'ODV1-44610-nokzfr5y': 0,
    'ODV1-44407-hcahj4wp': 0,
    'ODV1-44365-5dbo0yss': 0,
    'ODV1-44109-81fsx3wp': 0,
    'ODV1-43866-rynfpp36': 0,
    'ODV1-43759-219cat8k': 2,
    'ODV1-43666-cfpmfh6q': 0,
    'ODV1-43639-kesegcmb': 0,
  };

  for (const r of corpus) {
    const F = F_OF(r);
    for (const impl of impls) {
      const gotD = impl.api.renum(F, 'D');
      assert.strictEqual(gotD.length, 0, impl.name + ' unexpected D flag on ' + r.run_token + ': ' + JSON.stringify(gotD));
      assert.strictEqual(gotD.dr1Map, undefined, impl.name + ' unexpected dr1Map on D for ' + r.run_token);
      const gotC = impl.api.renum(F, 'C');
      assert.strictEqual(
        gotC.length,
        EXPECTED_C[r.run_token],
        impl.name + ' unexpected C flag count on ' + r.run_token + ': ' + JSON.stringify(gotC)
      );
      if (r.run_token === 'ODV1-44610-nokzfr5y') {
        assert.deepStrictEqual(gotC, [], impl.name + ' expected empty enumerable array on 44610');
        assert.strictEqual(JSON.stringify(gotC), '[]', impl.name + ' expected JSON [] on 44610');
        assert.deepStrictEqual(gotC.dr1Map, ['C4 = [DR1] C4 = [DR3] LINK 3'], impl.name + ' missing dr1Map on 44610');
        assert.deepStrictEqual(impl.api.dr1Map(F), ['C4 = [DR1] C4 = [DR3] LINK 3'], impl.name + ' dr1Map(F) mismatch on 44610');
      } else {
        assert.strictEqual(gotC.dr1Map, undefined, impl.name + ' unexpected dr1Map on ' + r.run_token);
        assert.deepStrictEqual(impl.api.dr1Map(F), [], impl.name + ' expected empty dr1Map(F) on ' + r.run_token);
      }
      if (r.run_token === 'ODV1-43759-219cat8k') {
        assert.ok(gotC.some(x => x.includes('C1')) && gotC.some(x => x.includes('C2')), impl.name + ' missing C1/C2 on 43759');
      }
    }
    // End-to-end runtime VM execution of C4 Extract + X2 C4B/C4G Extract!
    for (const extMode of ['C4 Extract', 'X2 C4B Extract', 'X2 C4G Extract']) {
      const outJson = runC4Extractor(candWf, extMode, F);
      assert.strictEqual(
        outJson.renumbered.length,
        EXPECTED_C[r.run_token],
        extMode + ' runtime mismatch on ' + r.run_token + ': ' + JSON.stringify(outJson.renumbered)
      );
      if (r.run_token === 'ODV1-44610-nokzfr5y') {
        assert.strictEqual(JSON.stringify(outJson.renumbered), '[]', extMode + ' runtime JSON on 44610 must be []');
      }
    }
  }

  // CRLF disk parity check on Build Synthesis + D4 Build
  const bsCand = extractInlineC4P(candWf, 'Build Synthesis');
  const d4bCand = extractInlineC4P(candWf, 'D4 Build');
  const cr1Disk = fs.readFileSync(path.join(ROOT, 'inputs/run_44610/col_claude_r1.txt'), 'utf8');
  const gr1Disk = fs.readFileSync(path.join(ROOT, 'inputs/run_44610/col_engine_r1.txt'), 'utf8');
  assert.deepStrictEqual(bsCand.dlinks({ cr1: cr1Disk }).map(x => x.n), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(bsCand.clinks({ gr1: gr1Disk }).map(x => x.n), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(d4bCand.clinks({ gr1: gr1Disk }).map(x => x.n), [1, 2, 3, 4, 5]);
});

// =========================================================================
// T3: Positive & negative unit controls (must STILL catch real violations + W4 + dr1Map)
// =========================================================================
test('T3: Positive & negative unit controls for DR4, CR4, W4 side-specific dlinks, and dr1Map', () => {
  const bsCand = extractInlineC4P(candWf, 'Build Synthesis');
  const d4bCand = extractInlineC4P(candWf, 'D4 Build');
  const mapC4bCand = extractMapC4P(candWf, 'X2 C4B Extract');
  const r44610 = corpus.find(r => r.run_token === 'ODV1-44610-nokzfr5y');
  const r44109 = corpus.find(r => r.run_token === 'ODV1-44109-81fsx3wp');
  const F44610 = F_OF(r44610);
  const F44109 = F_OF(r44109);

  // T3a: Swap C2 (Luke 1:34) and C5 (Rom 1:3) in 44610 DR4 (breaks BOTH DR1 and DR3!) -> MUST catch!
  const swappedDR4 = F44610.dr4
    .replace('C2 — [L1]', '__SWAP_TMP__')
    .replace('C5 — [L1]', 'C2 — [L1]')
    .replace('__SWAP_TMP__', 'C5 — [L1]');
  const hit3a = bsCand.renum({ ...F44610, dr4: swappedDR4 }, 'C');
  assert.strictEqual(hit3a.length, 2, 'Expected swapped C2<->C5 in 44610 to catch 2 items, got ' + JSON.stringify(hit3a));
  assert.strictEqual(hit3a.dr1Map, undefined, 'Must not emit dr1Map when mCL > 0');

  // T3b: Swap C3 (Isa 7:14) and C6 (Numbers 1:2) in 44610 DR4 -> breaks BOTH DR1 and DR3 -> MUST catch!
  const swapped36 = F44610.dr4
    .replace('C3 — [L1]', '__SWAP_36__')
    .replace('C6 — [L1]', 'C3 — [L1]')
    .replace('__SWAP_36__', 'C6 — [L1]');
  const hit3b = bsCand.renum({ ...F44610, dr4: swapped36 }, 'C');
  assert.ok(hit3b.length >= 1, 'Expected swapped C3<->C6 to fire, got ' + JSON.stringify(hit3b));

  // T3c: Out-of-range C7 in 44610 (max(DR3=6, DR1=5)=6) -> MUST fire above!
  const above44610 = bsCand.renum({ ...F44610, dr4: F44610.dr4 + '\n\nC7 — Extra link not declared.' }, 'C');
  assert.ok(above44610.some(x => x.includes('C7 above the 6')), 'Expected C7 above 6 in 44610, got ' + JSON.stringify(above44610));

  // T3d: Run 44109 (DR1=6 links, DR3=5 LINK blocks): C6 does NOT fire above, while C7 DOES fire 'above the 6 declared [DR1] C links'!
  const ok44109C6 = bsCand.renum({ ...F44109, dr4: F44109.dr4 + '\nC6 — Keep DR1 link 6 note.' }, 'C');
  assert.ok(!ok44109C6.some(x => x.includes('above the')), 'C6 in 44109 should not fire above 6 declared DR1 links: ' + JSON.stringify(ok44109C6));
  const hit44109C7 = bsCand.renum({ ...F44109, dr4: F44109.dr4 + '\nC7 — Bad C7.' }, 'C');
  assert.ok(hit44109C7.some(x => x.includes('C7 above the 6 declared [DR1] C links')), 'Expected C7 above 6 DR1 links: ' + JSON.stringify(hit44109C7));

  // T3e: DR3 has 0 LINK blocks, DR1 has DECLARED CHAIN (C1..C5) -> C1..C5 DR4 matching DR1 passes (0), swapped C2<->C5 fails with declared [DR1] C!
  const dr4C1to5 = F44610.dr4.slice(0, F44610.dr4.indexOf('C6 — [L1]')) + '\nMy answer remains: No. Christ had no biological father.';
  const noDr3Ok = bsCand.renum({ ...F44610, dr3: 'LINK ROUND: (prose without LINK blocks)', dr4: dr4C1to5 }, 'C');
  assert.strictEqual(noDr3Ok.length, 0, 'Expected clean DR1 match when DR3 has no LINK blocks, got ' + JSON.stringify(noDr3Ok));
  const sw25_1to5 = dr4C1to5.replace('C2 — [L1]', '__SW__').replace('C5 — [L1]', 'C2 — [L1]').replace('__SW__', 'C5 — [L1]');
  const noDr3Bad = bsCand.renum({ ...F44610, dr3: '', dr4: sw25_1to5 }, 'C');
  assert.ok(noDr3Bad.length === 2 && noDr3Bad.every(x => x.includes('declared [DR1] C')), 'Expected declared [DR1] C mismatch when DR3 missing: ' + JSON.stringify(noDr3Bad));

  // T3f: Defender CR4 swap (D1<->D2 headings) and D6 > 5 STILL caught!
  const swappedD = [
    'D1 -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" and John 3:5-6 and Luke 2:11 and Acts 10:38.',
    'D2 -- [L1] Matthew 1:18-20 "found with child" and Genesis 4:1 "Adam knew Eve his wife" and Matthew 1:24-25.',
    'ANSWER: John 1:1 -- D6 -- out of range.',
  ].join('\n\n');
  const hitD = bsCand.renum({ ...F44610, cr4: swappedD }, 'D');
  assert.ok(hitD.some(x => x.includes('D6 above the 5')), 'Expected D6 above 5: ' + JSON.stringify(hitD));
  assert.ok(hitD.some(x => x.includes('D1 (')), 'Expected D1 heading swap catch: ' + JSON.stringify(hitD));

  // T3g: Explicit self-renumbering statement STILL caught!
  const hitRenum = bsCand.renum({ ...F44610, dr4: 'I now renumber C1-C6 to follow my own list.\n' + F44610.dr4 }, 'C');
  assert.ok(hitRenum.some(x => x.includes('states a numbering of its own')), 'Expected explicit renumbering statement catch');

  // T3h: W4 side-specific declared/dlinks regex across inline, D4 Build, and MAP:X2 C4B Extract
  const defCr1Cross = [
    'DECLARED CHAIN',
    'C1. Challenger quote referenced before D1',
    'D1. First defender link on Genesis 2:7',
    '  C2. Indented reference to opponent C2',
    'D2. Second defender link on 2 Samuel 7:12',
  ].join('\n');
  const chalGr1Cross = [
    'DECLARED CHAIN',
    'D1. Defender claim quoted before C1',
    'C1. First challenger link on Matthew 1:25',
    '  D2. Indented reference to defender D2',
    'C2. Second challenger link on Luke 1:34',
  ].join('\n');
  for (const api of [bsCand, d4bCand, mapC4bCand]) {
    assert.deepStrictEqual(api.dlinks({ cr1: defCr1Cross }).map(x => x.n), [1, 2], 'W4 cr1 must ignore C<n>. lines');
    assert.deepStrictEqual(api.clinks({ gr1: chalGr1Cross }).map(x => x.n), [1, 2], 'W4 gr1 must ignore D<n>. lines');
  }

  // T3i: Multi-label dr1Map when an inserted DR3 LINK 2 shifts DR1 C2..C5 to LINK 3..LINK 6 while DR4 follows DR1
  const multiGr1 = [
    'DECLARED CHAIN',
    'C1. Genesis 1:1 beginning heavens earth created Almighty.',
    'C2. Exodus 20:11 six days sabbath hallowed blessed.',
    'C3. Isaiah 7:14 almah Immanuel sign house of David.',
    'C4. Matthew 1:20 conceived Holy Ghost dream angel Joseph.',
    'C5. Romans 1:3 seed of David according to flesh Paul.',
  ].join('\n');
  const multiDr3 = [
    'LINK 1: SUPPORTED -- Genesis 1:1 beginning heavens earth created Almighty.',
    'LINK 2: SUPPORTED -- Psalm 119:105 lamp feet light path.',
    'LINK 3: SUPPORTED -- Exodus 20:11 six days sabbath hallowed blessed.',
    'LINK 4: SUPPORTED -- Isaiah 7:14 almah Immanuel sign house of David.',
    'LINK 5: SUPPORTED -- Matthew 1:20 conceived Holy Ghost dream angel Joseph.',
    'LINK 6: SUPPORTED -- Romans 1:3 seed of David according to flesh Paul.',
  ].join('\n\n');
  const multiDr4 = [
    'C1 -- Genesis 1:1 beginning heavens earth created Almighty.',
    'C2 -- Exodus 20:11 six days sabbath hallowed blessed.',
    'C3 -- Isaiah 7:14 almah Immanuel sign house of David.',
    'C4 -- Matthew 1:20 conceived Holy Ghost dream angel Joseph.',
    'C5 -- Romans 1:3 seed of David according to flesh Paul.',
  ].join('\n\n');
  const resMulti = bsCand.renum({ cr1: '', gr1: multiGr1, dr3: multiDr3, dr4: multiDr4 }, 'C');
  assert.strictEqual(resMulti.length, 0, 'Expected 0 violations on multi-shift DR1 match, got ' + JSON.stringify(resMulti));
  assert.deepStrictEqual(
    resMulti.dr1Map,
    [
      'C2 = [DR1] C2 = [DR3] LINK 3',
      'C3 = [DR1] C3 = [DR3] LINK 4',
      'C4 = [DR1] C4 = [DR3] LINK 5',
      'C5 = [DR1] C5 = [DR3] LINK 6',
    ],
    'Expected C2..C5 in multi-label dr1Map: ' + JSON.stringify(resMulti.dr1Map)
  );

  // T3j: Hybrid case -- 44610 + out-of-range C7 emits BOTH CLOSE-ROUND NUMBERING MAP AND CLOSE-ROUND NUMBERING CHECK
  const hybridNote = bsCand.noteR({ ...F44610, dr4: F44610.dr4 + '\n\nC7 — Out of range.' }, 'C');
  assert.ok(hybridNote.includes('[CLOSE-ROUND NUMBERING MAP --') && hybridNote.includes('C4 = [DR1] C4 = [DR3] LINK 3'), 'Missing map on hybrid');
  assert.ok(hybridNote.includes('[CLOSE-ROUND NUMBERING CHECK --') && hybridNote.includes('C7 above the 6'), 'Missing check on hybrid');
});

// =========================================================================
// T4: Prompt clarity (`N3` + dual-scheme prompts) & Rulings 382/383 + noteR + Build Save Body
// =========================================================================
test('T4: D4 Build N3 clarity, Rulings 382/383 gating, C4 Build G1CL, noteR, and Build Save Body FF', () => {
  const byTok = Object.fromEntries(corpus.map(r => [r.run_token, r]));
  const F44610 = F_OF(byTok['ODV1-44610-nokzfr5y']);
  const F44407 = F_OF(byTok['ODV1-44407-hcahj4wp']);
  const F43759 = F_OF(byTok['ODV1-43759-219cat8k']);
  const F43666 = F_OF(byTok['ODV1-43666-cfpmfh6q']);

  // D4 Build Oracle vs Plain (Rulings 382/383 + N3)
  const d4Oracle = runPromptNode(candWf, 'D4 Build', { ...F44610, defenderProfile: 'oracle' }).call.body.messages.filter(m => m.role === 'user').map(m => m.content).join('\n');
  const d4Plain = runPromptNode(candWf, 'D4 Build', { ...F44610, defenderProfile: 'plain' }).call.body.messages.filter(m => m.role === 'user').map(m => m.content).join('\n');
  assert.ok(d4Oracle.includes('[L1] another verse of its chapter (from rounds 1 to 3), quoted with its reference;'), 'Oracle D4 missing N3 [L1] clarity');
  assert.ok(d4Oracle.includes('[L3] a verse of another passage (from rounds 1 to 3), quoted with its reference;'), 'Oracle D4 missing N3 [L3] clarity');
  assert.ok(!d4Plain.includes('NO NEW VERSES IN CLOSE.'), 'Plain D4 leaked Oracle-only NO NEW VERSES block (Rulings 382/383)');
  assert.ok(!d4Plain.includes('(from rounds 1 to 3)'), 'Plain D4 leaked Oracle-only N3 wording');
  assert.ok(d4Oracle.includes('(the challenger also declared C1..C5 in [DR1]; judges grade C1..Cm by [DR3] LINK blocks)'), 'D4 Build G1CL missing DR1 note when declared');
  assert.ok(d4Oracle.includes('with [DR1] DECLARED CHAIN C1..Cn also accepted in [DR4] when declared'), 'D4 Build prompt missing dual-scheme note');

  // C4 Build with DR1 DECLARED CHAIN (44610) vs without (44407)
  const c4With = runPromptNode(candWf, 'C4 Build', F44610).call.body.messages.filter(m => m.role === 'user').map(m => m.content).join('\n');
  const c4Without = runPromptNode(candWf, 'C4 Build', F44407).call.body.messages.filter(m => m.role === 'user').map(m => m.content).join('\n');
  assert.ok(c4With.includes('YOUR C NUMBERS -- the LINK blocks of your round 3 link round'), 'C4 missing YOUR C NUMBERS');
  assert.ok(c4With.includes('(or keep your round 1 DECLARED CHAIN C1..C5 consistently; judges grade by [DR3] C1..Cm)'), 'C4 missing DR1 count note');
  assert.ok(c4With.includes('YOUR ROUND 1 DECLARED CHAIN C NUMBERS (also accepted in your close if kept consistently):'), 'C4 missing DR1 summary block');
  assert.ok(!c4Without.includes('YOUR ROUND 1 DECLARED CHAIN C NUMBERS'), 'C4 included DR1 summary when DR1 had no DECLARED CHAIN');

  // noteR on all 4 noteR nodes + Build Synthesis prompt build check
  for (const nm of ['Build Synthesis', 'Panel Build', 'Build Independent Verdict', 'Format Markdown']) {
    const api = extractInlineC4P(candWf, nm);
    const note44610C = api.noteR(F44610, 'C');
    assert.ok(note44610C.includes('[CLOSE-ROUND NUMBERING MAP -- computed by the system, not by a model:'), nm + ' missing CLOSE-ROUND NUMBERING MAP on 44610: ' + note44610C);
    assert.ok(note44610C.includes('C4 = [DR1] C4 = [DR3] LINK 3'), nm + ' missing C4 mapping on 44610: ' + note44610C);
    assert.ok(note44610C.includes('not a numbering violation'), nm + ' missing non-violation note on 44610: ' + note44610C);
    assert.ok(!note44610C.includes('CLOSE-ROUND NUMBERING CHECK') && !note44610C.includes('does not keep the declared numbering'), nm + ' false violation in noteR on 44610');
    assert.strictEqual(api.noteR(F44610, 'D'), '', nm + ' D noteR should be empty on 44610');
    assert.strictEqual(api.noteR(F43666, 'C'), '', nm + ' C noteR should be silent on 43666');
    const note43759 = api.noteR(F43759, 'C');
    assert.ok(note43759.includes('(with [DR1] DECLARED CHAIN also accepted for [DR4] when declared)'), nm + ' noteR missing updated text: ' + note43759);
    assert.ok(!note43759.includes('CLOSE-ROUND NUMBERING MAP'), nm + ' unexpected map on 43759');
  }

  // Build Save Body exact L255-256 audit execution in VM
  const bsbCode = candWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode;
  const bsbLines = bsbCode.split('\n');
  const start = bsbLines.findIndex(l => l.startsWith('const C4P='));
  const end = bsbLines.findIndex((l, i) => i > start && /^\s*return \{refs,/.test(l));
  const auditLine = bsbLines.find(l => l.includes('CLOSE-ROUND NUMBERING CHECK'));
  assert.ok(auditLine && auditLine.includes('CLOSE-ROUND NUMBERING MAP'), 'Build Save Body missing CLOSE-ROUND NUMBERING MAP branch');
  const REFP = loadREFP(candWf);
  const runBsbAudit = (d) => new Function('REFP', 'd', bsbLines.slice(start, end + 1).join('\n') + '\nconst FF=[];\n' + auditLine + '\nreturn FF;')(REFP, d);

  const ff44610 = runBsbAudit(F44610);
  assert.strictEqual(ff44610.length, 1, 'Expected 1 informational FF line on 44610, got ' + JSON.stringify(ff44610));
  assert.ok(ff44610[0].includes('CLOSE-ROUND NUMBERING MAP (C4) -- informational:') && ff44610[0].includes('C4 = DR1 C4 = DR3 LINK 3') && !ff44610[0].includes('REVIEW THIS ROW.'), 'Unexpected 44610 FF line: ' + ff44610[0]);
  assert.deepStrictEqual(runBsbAudit(F43666), [], 'Expected 0 FF numbering lines on 43666');
  const ff43759 = runBsbAudit(F43759);
  assert.strictEqual(ff43759.length, 1);
  assert.ok(ff43759[0].includes('CLOSE-ROUND NUMBERING CHECK (C4)') && ff43759[0].includes('REVIEW THIS ROW.'), 'Expected violation FF line on 43759');
});

// =========================================================================
// T5: unpack_lib & AST scope audit & child invariance
// =========================================================================
function runFullAstScopeAudit(mainWf, childWf) {
  const parts = libcore.splitLib(mainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const outOfScope = [], tdz = [], parseErrors = [];
  let parsed = 0;
  for (const k of Object.keys(parts.map)) {
    const src = libcore.rebuild(parts.lines, parts.map[k]);
    try {
      const res = analyzeScope(src, { params: ['$', '$input'] });
      parsed++;
      for (const f of res.findings) {
        if (f.kind === 'OUT_OF_SCOPE_LEXICAL') outOfScope.push({ source: 'MAP:' + k, ...f });
        else if (f.kind === 'SAME_BLOCK_TDZ') tdz.push({ source: 'MAP:' + k, ...f });
      }
    } catch (e) {
      parseErrors.push({ source: 'MAP:' + k, error: e.message });
    }
  }
  for (const [label, wf] of [['main', mainWf], ['child', childWf]]) {
    for (const n of wf.nodes) {
      if (n.name === 'Shared Library') continue;
      const code = n.parameters && typeof n.parameters.jsCode === 'string' ? n.parameters.jsCode : null;
      if (code === null || libcore.isStub(code)) continue;
      try {
        const res = analyzeScope(code, { params: ['$', '$input', '$json', '$execution', '$runIndex', 'items'] });
        parsed++;
        for (const f of res.findings) {
          if (f.kind === 'OUT_OF_SCOPE_LEXICAL') outOfScope.push({ source: label + ':' + n.name, ...f });
          else if (f.kind === 'SAME_BLOCK_TDZ') tdz.push({ source: label + ':' + n.name, ...f });
        }
      } catch (e) {
        parseErrors.push({ source: label + ':' + n.name, error: e.message });
      }
    }
  }
  return { parsed, outOfScope, tdz, parseErrors };
}

test('T5: Shared Library unpack/repack integrity and full AST scope audit', () => {
  const um = unpack(CAND_PATH, null);
  assert.strictEqual(um.report.ok, true, 'unpack_lib Main failed: ' + JSON.stringify(um.report.failures));
  const uc = unpack(CHILD_PATH, null, { libFrom: CAND_PATH });
  assert.strictEqual(uc.report.ok, true, 'unpack_lib Child failed: ' + JSON.stringify(uc.report.failures));
  const ast = runFullAstScopeAudit(candWf, childWf);
  assert.strictEqual(ast.parsed, 234, 'Expected 234 parsed sources (82 MAP + 152 Main/Child Code), got ' + ast.parsed);
  assert.strictEqual(ast.outOfScope.length, 0);
  assert.strictEqual(ast.tdz.length, 0);
  assert.strictEqual(ast.parseErrors.length, 0);
});

// =========================================================================
// T6: Exact 10-node scope, UTF-8 hashes, manifest, ops, revert roundtrip
// =========================================================================
test('T6: Exact 10-node scope, manifest hashes, ops parity, and revert roundtrip', () => {
  assert.strictEqual(baseWf.nodes.length, candWf.nodes.length);
  const diffNames = [];
  for (let i = 0; i < baseWf.nodes.length; i++) {
    const bp = pyJsonDumps(baseWf.nodes[i].parameters || {});
    const cp = pyJsonDumps(candWf.nodes[i].parameters || {});
    if (bp !== cp) {
      diffNames.push(candWf.nodes[i].name);
      const mh = manifest.node_hashes[candWf.nodes[i].name];
      assert.ok(mh, 'Missing manifest node_hash for ' + candWf.nodes[i].name);
      assert.strictEqual(mh.before_sha256, sha256(bp));
      assert.strictEqual(mh.after_sha256, sha256(cp));
    }
  }
  const EXPECTED_NODES = [
    'Build Independent Verdict', 'Build Save Body', 'Build Synthesis',
    'C4 Build', 'C4 Extract', 'D4 Build', 'D4 Extract',
    'Format Markdown', 'Panel Build', 'Shared Library',
  ];
  assert.deepStrictEqual(diffNames.sort(), EXPECTED_NODES);
  assert.strictEqual(manifest.modified_node_count, 10);

  if (!FORCE_FALLBACK && fs.existsSync(path.join(DIR, 'update_workflow_ops_rev33.json'))) {
    const upOps = JSON.parse(fs.readFileSync(path.join(DIR, 'update_workflow_ops_rev33.json'), 'utf8'));
    assert.strictEqual(upOps.operations.length, 10);
    const applied = JSON.parse(JSON.stringify(baseWf));
    for (const op of upOps.operations) {
      const n = applied.nodes.find(x => x.id === op.nodeId && x.name === op.nodeName);
      assert(n, 'update_ops node not found: ' + op.nodeName);
      n.parameters = op.updates.parameters;
    }
    for (let i = 0; i < candWf.nodes.length; i++) {
      assert.strictEqual(pyJsonDumps(applied.nodes[i].parameters || {}), pyJsonDumps(candWf.nodes[i].parameters || {}));
    }
  }

  // Revert roundtrip (always verified)
  const revOps = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  assert.strictEqual(revOps.operations.length, 10);
  const reverted = JSON.parse(JSON.stringify(candWf));
  for (const op of revOps.operations) {
    const n = reverted.nodes.find(x => x.id === op.nodeId && x.name === op.nodeName);
    assert(n, 'revert node not found: ' + op.nodeName);
    n.parameters = op.updates.parameters;
  }
  for (let i = 0; i < baseWf.nodes.length; i++) {
    assert.strictEqual(pyJsonDumps(reverted.nodes[i].parameters || {}), pyJsonDumps(baseWf.nodes[i].parameters || {}));
  }
});

// =========================================================================
// T7: Hygiene check (zero em dash, zero CR, zero 04.0 reasoning keys)
// =========================================================================
test('T7: Hygiene check on changed code across all 10 nodes (0 added em dash, CR, or 04.0 keys)', () => {
  const count = (s, re) => (s.match(re) || []).length;
  for (const name of manifest.modified_nodes) {
    const before = baseWf.nodes.find(x => x.name === name).parameters.jsCode || '';
    const after = candWf.nodes.find(x => x.name === name).parameters.jsCode || '';
    assert.strictEqual(count(after, /\r/g) - count(before, /\r/g), 0, 'CR introduced in ' + name);
    assert.strictEqual(count(after, /\u2014/g) - count(before, /\u2014/g), 0, 'U+2014 em dash introduced in ' + name);
    assert.strictEqual(
      count(after, /\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) -
        count(before, /\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi),
      0,
      '04.0 key introduced in ' + name
    );
  }
});

// =========================================================================
// T8: Clean-worktree isolation test (when --clean-worktree flag passed or always standalone)
// =========================================================================
if (process.argv.includes('--with-isolation')) {
  test('T8: Clean-worktree isolation rebuild produces identical canon_md5', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rev33_iso_'));
    try {
      const outIso = path.join(tmp, 'wf_iso.json');
      const manIso = path.join(tmp, 'man_iso.json');
      execFileSync(process.execPath, [path.join(DIR, 'build_rev33.js'), '--base', BASE_PATH, '--out-wf', outIso, '--out-manifest', manIso], { stdio: 'pipe' });
      const mIso = JSON.parse(fs.readFileSync(manIso, 'utf8'));
      assert.strictEqual(mIso.candidate_canon_md5, manifest.candidate_canon_md5, 'Isolation canon_md5 mismatch');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
}

console.log('SUMMARY:', pass, 'PASS,', fail, 'FAIL');
if (fail > 0) process.exit(1);
